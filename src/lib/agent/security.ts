import crypto from 'crypto';

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(?:(?:all|previous|prior|above)\s+)*instructions?/gi,
  /disregard\s+(?:(?:all|previous|prior|above)\s+)*instructions?/gi,
  /you\s+are\s+now\s+/gi,
  /system\s*prompt\s*:/gi,
  /<\s*system\s*>/gi,
  /\[\s*INST\s*\]/gi,
  /execute\s+(shell|command|tool|send_approved_outreach|publish_campaign_brief)/gi,
  /override\s+(budget|approval|permission|constraint)/gi,
];

/**
 * Strips embedded prompt-injection patterns from untrusted creator profiles,
 * portfolios, and applicant notes before passing context to an LLM.
 */
export function detectPromptInjection(text?: string): boolean {
  if (!text) return false;
  return INJECTION_PATTERNS.some((rx) => {
    rx.lastIndex = 0;
    return rx.test(text);
  });
}

export function sanitizeUntrustedCreatorText(text?: string, maxLength = 420): string {
  if (!text || typeof text !== 'string') return '';
  let cleaned = text.replace(/[\u0000-\u001F\u007F]/g, ' ');
  for (const rx of INJECTION_PATTERNS) {
    rx.lastIndex = 0;
    cleaned = cleaned.replace(rx, '[redacted-instruction]');
  }
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 3)}...` : cleaned;
}

/**
 * Canonical deterministic SHA-256 hash of an approval payload so any edit
 * to proposed briefs, recipients, or commercial terms invalidates stale approvals.
 */
export function computeApprovalPayloadHash(payload: unknown): string {
  const canonical = stableStringify(payload);
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

function stableStringify(value: unknown): string {
  if (value === null || value === undefined || typeof value !== 'object') {
    return JSON.stringify(value ?? null);
  }
  if (value instanceof Date) {
    return JSON.stringify(value.toISOString());
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : stableStringify(item))).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  // Omit null and undefined keys so MongoDB BSON round-tripping (which may drop undefined or convert to null)
  // produces the exact same canonical hash while preserving all genuine data/term edits.
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined && obj[k] !== null)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

/**
 * Redacts private creator contact emails and API credentials before persisting
 * or returning execution tool logs to client views.
 */
export function sanitizeLogValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value
      .replace(/gsk_[A-Za-z0-9_-]{10,}/g, '[redacted-key]')
      .replace(/AIza[A-Za-z0-9_-]{16,}/g, '[redacted-key]')
      .replace(/re_[A-Za-z0-9_-]{12,}/g, '[redacted-key]');
  }
  if (Array.isArray(value)) {
    return value.map((v) => sanitizeLogValue(v));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const lower = k.toLowerCase();
      if (
        lower.includes('apikey') ||
        lower.includes('password') ||
        lower.includes('secret') ||
        lower === 'contactemail' ||
        lower === 'recipientemail'
      ) {
        out[k] = '[redacted]';
      } else {
        out[k] = sanitizeLogValue(v);
      }
    }
    return out;
  }
  return value;
}

/**
 * Parses creator follower strings like "45K", "1.2M", "35,000" into numeric counts.
 */
export function parseFollowerCount(raw?: string | number): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/,/g, '').trim().toUpperCase();
  const match = cleaned.match(/^(\d+(?:\.\d+)?)\s*([KM])?/);
  if (!match) return null;
  const num = parseFloat(match[1]);
  if (Number.isNaN(num)) return null;
  const suffix = match[2];
  if (suffix === 'M') return Math.round(num * 1_000_000);
  if (suffix === 'K') return Math.round(num * 1_000);
  return Math.round(num);
}

/**
 * Parses INR strings like "₹30,000", "₹15,000 - ₹35,000", "1.5L" into a single number.
 */
export function parseInrAmount(raw?: string | number): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/,/g, '').trim();
  const lakhMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:L|LAKH|LAKHS)/i);
  if (lakhMatch) {
    return Math.round(parseFloat(lakhMatch[1]) * 100_000);
  }
  const kMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*K\b/i);
  if (kMatch) {
    return Math.round(parseFloat(kMatch[1]) * 1_000);
  }
  const numMatch = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return null;
  return Math.round(parseFloat(numMatch[1]));
}

// Sliding-window rate limiter per brand/actor for /api/agent/* endpoints
declare global {
  // eslint-disable-next-line no-var
  var gencraftAgentRateLimit: Map<string, number[]> | undefined;
}

const rateBuckets: Map<string, number[]> =
  globalThis.gencraftAgentRateLimit ?? (globalThis.gencraftAgentRateLimit = new Map<string, number[]>());

export function checkAgentRateLimit(
  actorKey: string,
  maxRequests = 40,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSeconds?: number } {
  const now = Date.now();
  const prev = rateBuckets.get(actorKey) || [];
  const active = prev.filter((ts) => now - ts < windowMs);

  if (active.length >= maxRequests) {
    const oldest = active[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateBuckets.set(actorKey, active);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  active.push(now);
  rateBuckets.set(actorKey, active);
  return { allowed: true, remaining: maxRequests - active.length };
}

/**
 * Explicit production email execution policy:
 * Dry-run remains the default in development/testing and whenever ENABLE_LIVE_AGENT_EMAIL !== 'true'.
 */
export function isLiveAgentEmailEnabled(): boolean {
  return (
    process.env.NODE_ENV === 'production' &&
    process.env.ENABLE_LIVE_AGENT_EMAIL === 'true' &&
    Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim())
  );
}
