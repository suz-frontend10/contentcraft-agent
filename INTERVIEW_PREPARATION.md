# GenCraft (`contentcraft-agent`) — Resume & Interview Preparation Guide

---

## 1. Resume Positioning & ATS-Friendly Bullets

**Project Title**: **GenCraft (`contentcraft-agent`) — Agentic AI Instagram Creator Collaboration Platform**  
**Verified Stack**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, MongoDB, Mongoose, Zod, Node.js `scrypt`, Groq (`llama-3.3-70b-versatile`), Google Gemini (`gemini-1.5-flash`), Resend

### Recommended Resume Bullets (Evidence-Based Only)
- Architected a full-stack **Next.js 14 / TypeScript / MongoDB** creator-brand marketplace and **Campaign Agent** orchestrator supporting natural-language requirement parsing, constraint-aware creator shortlisting, and stateful Paid/Barter collaboration workflows across 40 API routes and 14 Mongoose models.
- Engineered a **hybrid tool-calling agent** (`orchestrator.ts`) unifying **Groq (`llama-3.3-70b-versatile`)** and **Gemini (`gemini-1.5-flash`)** behind `LlmProviderAdapter` with Zod-validated allowlisted tools (`15` tools), deterministic budget knapsack optimization, prompt-injection sanitization, and SHA-256 hash-verified human approval gates.
- Eliminated an `O(N)` (`2N`) sequential MongoDB telemetry bottleneck in hybrid ranking via single-query `MarketplaceEventModel.aggregate` batching (`16` -> `1` query for `8` candidates with identical outputs) and hardened session/ownership security (`scrypt$` hashing, DB-persisted session tokens, participant-isolated audits, SVG XSS prevention).
- Built a deterministic **20-scenario agent evaluation suite** (plus `148` passing unit/integration tests and an isolated `next start` production smoke test) covering clarification gates, approval edits, duplicate event deduplication, HTTP `429`/`503`/timeout recovery, and cross-tenant `403` isolation.

---

## 2. Walkthrough of One Complete Request Lifecycle

**Example**: *"Find 5 Telugu skincare creators in AP/TS (20K–80K followers) for ₹30,000, 1 Reel + 30-day usage rights."*
1. **UI -> API (`CampaignAgentView.tsx` -> `POST /api/agent/run`)**: `requireBrandAgentAccess` authenticates the session cookie (`gencraft_session`), enforces `brand` role (`403` otherwise), and applies sliding-window rate limiting (`checkAgentRateLimit`).
2. **Requirement Extraction & Clarification Gate (`requirements.ts`)**: Extracts structured constraints (`creatorCount: 5`, `totalBudgetInr: 30000`, `preferredLanguages: ['Telugu']`, `locations: ['Andhra Pradesh', 'Telangana']`). If mandatory Paid budget were missing, execution pauses in `CLARIFICATION_REQUIRED` rather than inventing numbers.
3. **Hybrid Planning Orchestration (`orchestrator.ts`)**: `executeLiveLlmPlanningStrategy` sends tool schemas to `groqAdapter`/`geminiAdapter` within `MAX_TOOL_STEPS = 10` (`9000ms` timeout). If offline/unconfigured (and `requireLiveLlm` is false), `executeDeterministicPolicyStrategy` completes `search_creators` -> `evaluate_creators` -> `optimize_budget` -> `generate_campaign_brief` -> `draft_personalized_outreach` -> `publish_campaign_brief` -> `send_approved_outreach`.
4. **Deterministic Guardrails & Human Approval (`optimizer.ts`, `security.ts`)**: `checkCreatorCompatibility` enforces hard region/language/follower/licensing gates; `optimizeCampaignBudget` runs a bounded knapsack maximizing match fit under `₹30,000`. Side-effect tools only stage SHA-256 hashed `PENDING` approvals (`AWAITING_APPROVAL`) until the brand calls `POST /api/agent/runs/[id]/approve`.
5. **Event-Driven Adaptive Replanning (`apply/route.ts` -> `handleCreatorBriefReplyEvent`)**: When an assigned creator declines or quotes over remaining budget, `orchestrator.ts` deduplicates repeat events, locks `ACCEPTED` creators + confirmed spend, excludes rejected/over-budget candidates, and stages a replacement proposal cleanly.

---

## 3. High-Probability Interview Questions & Grounded Answers

1. **Why use a hybrid LLM + deterministic optimizer instead of letting the LLM pick creators and prices directly?**  
   LLMs are non-deterministic at arithmetic and prone to ignoring hard inequalities (`total <= ₹30,000`, follower bounds) or hallucinating unverified rates. Keeping `checkCreatorCompatibility` and `optimizeCampaignBudget` deterministic guarantees constraint satisfaction while letting the LLM handle fuzzy intent and tool selection.
2. **How do you guarantee the agent cannot send real emails or mutate briefs without user permission?**  
   Tools carry `hasSideEffects` and `requiresApproval` metadata (`tools.ts`). `publish_campaign_brief` and `send_approved_outreach` require an explicit `approvedActionId` whose SHA-256 `payloadHash` matches server-stored payload bytes (`orchestrator.ts`), plus `isLiveAgentEmailEnabled()` requires `NODE_ENV=production`, `ENABLE_LIVE_AGENT_EMAIL=true`, and `RESEND_API_KEY`.
3. **Why does `npm run eval:agent` pass cleanly while `npm run eval:agent:live` fails when API keys are missing?**  
   So tests never masquerade deterministic fallback as live LLM proof (`eval:agent:live` sets `requireLiveLlm: true`, explicitly throwing `LIVE_LLM_BLOCKED` when `GROQ_API_KEY` and `GOOGLE_GEMINI_API_KEY` are absent).
4. **What design patterns actually exist in this repo—and which ones did you intentionally skip?**  
   Implemented: **Adapter** (`ai/adapters.ts`), **Strategy** (`executeLiveLlmPlanningStrategy` vs `executeDeterministicPolicyStrategy`), **Repository + Scoped Cache** (`creatorRepository.ts`, `toolHelpers.ts`), **Command Registry** (`AGENT_TOOL_REGISTRY`), and **Finite State Machine** (`stateMachine.ts`, `agent/store.ts`). Skipped heavy IoC containers, multi-class inheritance hierarchies, Redis caches, and event buses that would overcomplicate a modular Next.js monolith.
5. **What happens in production if a user opens `POST /api/audit` or passes `x-user-id`?**  
   `getAuthenticatedUser` (`serverAuth.ts`) restricts `x-user-id` and raw-ID Bearer auth to `NODE_ENV !== 'production'` (and honors `DISABLE_DEV_HEADER_AUTH=true`). In our verified production smoke test (`next start -p 3001`), spoofed `x-user-id` headers returned `401 Unauthorized` on `/api/audit`, `/api/agent/history`, and `/api/outreach/email`.

For deep source navigation, see [CODEBASE_GUIDE.md](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/CODEBASE_GUIDE.md) and [DESIGN_PATTERNS.md](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/DESIGN_PATTERNS.md).
