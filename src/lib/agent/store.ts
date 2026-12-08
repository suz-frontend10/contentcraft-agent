import { connectToDatabase } from '../mongodb';
import { AgentRunModel } from '../models/AgentRun';
import { BrandPreferenceModel } from '../models/BrandPreference';
import {
  AgentRunRecord,
  AgentRunStatus,
  BrandPreferenceRecord,
  VALID_AGENT_TRANSITIONS,
} from '../../types/agent';

declare global {
  // eslint-disable-next-line no-var
  var gencraftAgentRunsMemory: Map<string, AgentRunRecord> | undefined;
  // eslint-disable-next-line no-var
  var gencraftBrandPrefsMemory: Map<string, BrandPreferenceRecord> | undefined;
}

const runsMemory: Map<string, AgentRunRecord> =
  globalThis.gencraftAgentRunsMemory ?? (globalThis.gencraftAgentRunsMemory = new Map<string, AgentRunRecord>());
const brandPrefsMemory: Map<string, BrandPreferenceRecord> =
  globalThis.gencraftBrandPrefsMemory ?? (globalThis.gencraftBrandPrefsMemory = new Map<string, BrandPreferenceRecord>());

function normalizeRunDoc(doc: any): AgentRunRecord {
  const req = doc.requirements
    ? Object.fromEntries(Object.entries(doc.requirements).map(([k, v]) => [k, v === null ? undefined : v]))
    : doc.requirements;
  return {
    ...doc,
    requirements: req,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt || new Date().toISOString(),
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt || new Date().toISOString(),
  };
}

export function transitionAgentRunStatus(
  run: AgentRunRecord,
  nextStatus: AgentRunStatus,
  reason?: string
): { allowed: boolean; reason?: string } {
  if (run.status === nextStatus) {
    if (reason) run.statusReason = reason;
    return { allowed: true };
  }
  const validTargets = VALID_AGENT_TRANSITIONS[run.status] || [];
  if (!validTargets.includes(nextStatus)) {
    return {
      allowed: false,
      reason: `Invalid agent run state transition from ${run.status} to ${nextStatus}.`,
    };
  }
  run.status = nextStatus;
  if (reason) run.statusReason = reason;
  return { allowed: true };
}

export async function saveAgentRun(run: AgentRunRecord): Promise<AgentRunRecord> {
  const stamped: AgentRunRecord = {
    ...run,
    updatedAt: new Date().toISOString(),
  };
  runsMemory.set(stamped.id, stamped);

  const conn = await connectToDatabase();
  if (conn) {
    try {
      const { id, createdAt, updatedAt, ...rest } = stamped;
      await AgentRunModel.findOneAndUpdate(
        { id },
        {
          $set: {
            ...rest,
            updatedAt: new Date(updatedAt),
          },
          $setOnInsert: {
            id,
            createdAt: new Date(createdAt || Date.now()),
          },
        },
        { upsert: true, new: true }
      );
    } catch (dbErr) {
      console.warn('MongoDB warning saving AgentRun (in-memory copy retained):', dbErr);
    }
  }

  return stamped;
}

export async function getAgentRunById(id: string): Promise<AgentRunRecord | null> {
  const conn = await connectToDatabase();
  if (conn) {
    try {
      const doc = await AgentRunModel.findOne({ id }).lean();
      if (doc) {
        const normalized = normalizeRunDoc(doc);
        runsMemory.set(id, normalized);
        return normalized;
      }
    } catch (dbErr) {
      console.warn('MongoDB warning reading AgentRun:', dbErr);
    }
  }
  return runsMemory.get(id) || null;
}

export async function listAgentRunsForBrand(brandId: string, limit = 30): Promise<AgentRunRecord[]> {
  const merged = new Map<string, AgentRunRecord>();

  const conn = await connectToDatabase();
  if (conn) {
    try {
      const docs = await AgentRunModel.find({ brandId })
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean();
      for (const doc of docs) {
        const norm = normalizeRunDoc(doc);
        merged.set(norm.id, norm);
        runsMemory.set(norm.id, norm);
      }
    } catch (dbErr) {
      console.warn('MongoDB warning listing AgentRuns:', dbErr);
    }
  }

  for (const run of Array.from(runsMemory.values())) {
    if (run.brandId === brandId && !merged.has(run.id)) {
      merged.set(run.id, run);
    }
  }

  return Array.from(merged.values())
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, limit);
}

export async function findAgentRunsByBriefId(briefId: string): Promise<AgentRunRecord[]> {
  const merged = new Map<string, AgentRunRecord>();

  const conn = await connectToDatabase();
  if (conn) {
    try {
      const docs = await AgentRunModel.find({
        $or: [
          { 'selectedCreators.briefId': briefId },
          { 'pendingApprovals.executionResult.briefId': briefId },
        ],
      }).lean();
      for (const doc of docs) {
        const norm = normalizeRunDoc(doc);
        merged.set(norm.id, norm);
        runsMemory.set(norm.id, norm);
      }
    } catch (dbErr) {
      console.warn('MongoDB warning finding AgentRuns by briefId:', dbErr);
    }
  }

  for (const run of Array.from(runsMemory.values())) {
    const matchesSelected = run.selectedCreators.some((c: any) => c.briefId === briefId);
    const matchesApproval = run.pendingApprovals.some((a: any) => a.executionResult?.briefId === briefId);
    if ((matchesSelected || matchesApproval) && !merged.has(run.id)) {
      merged.set(run.id, run);
    }
  }

  return Array.from(merged.values());
}

export async function getBrandPreferences(brandId: string, brandName = 'Brand Partner'): Promise<BrandPreferenceRecord> {
  const conn = await connectToDatabase();
  if (conn) {
    try {
      const doc: any = await BrandPreferenceModel.findOne({ brandId }).lean();
      if (doc) {
        const normalized: BrandPreferenceRecord = {
          brandId: doc.brandId,
          brandName: doc.brandName || brandName,
          preferredCollabType: doc.preferredCollabType,
          preferredLanguages: doc.preferredLanguages || [],
          preferredLocations: doc.preferredLocations || [],
          preferredNiches: doc.preferredNiches || [],
          typicalBudgetInr: doc.typicalBudgetInr,
          defaultUsageRights: doc.defaultUsageRights,
          preferredCreatorIds: doc.preferredCreatorIds || [],
          excludedCreatorIds: doc.excludedCreatorIds || [],
          pastCampaignCount: doc.pastCampaignCount || 0,
          updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : new Date().toISOString(),
        };
        brandPrefsMemory.set(brandId, normalized);
        return normalized;
      }
    } catch (dbErr) {
      console.warn('MongoDB warning fetching BrandPreference:', dbErr);
    }
  }

  return (
    brandPrefsMemory.get(brandId) || {
      brandId,
      brandName,
      preferredLanguages: [],
      preferredLocations: [],
      preferredNiches: [],
      preferredCreatorIds: [],
      excludedCreatorIds: [],
      pastCampaignCount: 0,
      updatedAt: new Date().toISOString(),
    }
  );
}

export async function updateBrandPreferences(
  brandId: string,
  brandName: string,
  patch: Partial<BrandPreferenceRecord>
): Promise<BrandPreferenceRecord> {
  const existing = await getBrandPreferences(brandId, brandName);
  const dedup = (arr: string[]) => Array.from(new Set(arr.filter(Boolean)));

  const updated: BrandPreferenceRecord = {
    ...existing,
    ...patch,
    brandId,
    brandName: brandName || existing.brandName,
    preferredLanguages: dedup([...(existing.preferredLanguages || []), ...(patch.preferredLanguages || [])]),
    preferredLocations: dedup([...(existing.preferredLocations || []), ...(patch.preferredLocations || [])]),
    preferredNiches: dedup([...(existing.preferredNiches || []), ...(patch.preferredNiches || [])]),
    preferredCreatorIds: dedup([...(existing.preferredCreatorIds || []), ...(patch.preferredCreatorIds || [])]),
    excludedCreatorIds: dedup([...(existing.excludedCreatorIds || []), ...(patch.excludedCreatorIds || [])]),
    updatedAt: new Date().toISOString(),
  };

  brandPrefsMemory.set(brandId, updated);

  const conn = await connectToDatabase();
  if (conn) {
    try {
      await BrandPreferenceModel.findOneAndUpdate(
        { brandId },
        { $set: { ...updated, updatedAt: new Date() } },
        { upsert: true, new: true }
      );
    } catch (dbErr) {
      console.warn('MongoDB warning updating BrandPreference:', dbErr);
    }
  }

  return updated;
}
