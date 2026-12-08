import crypto from 'crypto';
import { connectToDatabase } from '../mongodb';
import { MarketplaceEventModel, MarketplaceEventType } from '../models/MarketplaceEvent';

export interface TrackEventParams {
  eventType: MarketplaceEventType;
  briefId?: string;
  creatorId?: string;
  brandId?: string;
  engagementId?: string;
  position?: number;
  rankingScore?: number;
  modelVersion?: string;
  metadata?: Record<string, any>;
}

export type PersistenceStatus = 'durable' | 'buffered_in_memory' | 'failed';
export type StorageBackend = 'mongodb' | 'memory_buffer' | 'none';

export interface TrackEventResult {
  success: boolean;
  eventId: string;
  persistenceStatus: PersistenceStatus;
  storageBackend: StorageBackend;
  error?: string;
}

// Bounded memory buffer for local resilience and test environments
const MAX_MEMORY_EVENTS = 500;
const memoryEvents: any[] = [];
const seenEventIds = new Set<string>();

/**
 * Tracks a marketplace feedback or interaction event.
 * Honestly distinguishes durable MongoDB persistence from local in-memory buffering.
 */
export async function trackMarketplaceEvent(params: TrackEventParams): Promise<TrackEventResult> {
  // Validate event type
  if (!params.eventType) {
    return {
      success: false,
      eventId: '',
      persistenceStatus: 'failed',
      storageBackend: 'none',
      error: 'eventType is required',
    };
  }

  const eventId = `evt-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

  // Deduplication check
  if (seenEventIds.has(eventId)) {
    return {
      success: true,
      eventId,
      persistenceStatus: 'buffered_in_memory',
      storageBackend: 'memory_buffer',
    };
  }
  seenEventIds.add(eventId);

  const record = {
    eventId,
    eventType: params.eventType,
    briefId: params.briefId,
    creatorId: params.creatorId,
    brandId: params.brandId,
    engagementId: params.engagementId,
    position: params.position,
    rankingScore: params.rankingScore,
    modelVersion: params.modelVersion || 'gencraft-ml-hybrid-v2.2',
    metadata: params.metadata || {},
    createdAt: new Date(),
  };

  // Add to bounded memory buffer
  memoryEvents.push(record);
  if (memoryEvents.length > MAX_MEMORY_EVENTS) {
    const dropped = memoryEvents.shift();
    if (dropped?.eventId) seenEventIds.delete(dropped.eventId);
  }

  // Attempt durable persistence to MongoDB
  try {
    const conn = await connectToDatabase();
    if (conn) {
      await MarketplaceEventModel.create(record);
      return {
        success: true,
        eventId,
        persistenceStatus: 'durable',
        storageBackend: 'mongodb',
      };
    }
  } catch (err: any) {
    console.warn('[TelemetryWarning] MongoDB event write failed; buffered in memory:', err.message);
  }

  // If MongoDB was unavailable or failed, honestly return buffered_in_memory
  return {
    success: true,
    eventId,
    persistenceStatus: 'buffered_in_memory',
    storageBackend: 'memory_buffer',
    error: 'Durable MongoDB write unavailable; event buffered in local process memory.',
  };
}

export interface CreatorEventStats {
  impressions: number;
  views: number;
  shortlists: number;
  invitations: number;
  acceptances: number;
  declines: number;
  deliveriesApproved: number;
  deliveriesRejected: number;
  acceptanceRate: number;
  deliveryPassRate: number;
  telemetrySource: 'mongodb' | 'memory_buffer';
}

function summarizeEventCounts(
  counts: Record<string, number>,
  telemetrySource: 'mongodb' | 'memory_buffer'
): CreatorEventStats {
  const impressions = counts.RESULT_IMPRESSION || 0;
  const views = counts.CREATOR_VIEWED || 0;
  const shortlists = counts.CREATOR_SHORTLISTED || 0;
  const invitations = counts.INVITATION_SENT || 0;
  const acceptances = counts.PROPOSAL_ACCEPTED || 0;
  const declines = counts.PROPOSAL_DECLINED || 0;
  const deliveriesApproved = counts.DELIVERY_APPROVED || 0;
  const deliveriesRejected = counts.DELIVERY_REJECTED || 0;

  const totalDecisions = acceptances + declines;
  const acceptanceRate = totalDecisions > 0
    ? Number((acceptances / totalDecisions).toFixed(2))
    : (invitations > 0 ? Number((acceptances / invitations).toFixed(2)) : 0);
  const deliveryPassRate = (deliveriesApproved + deliveriesRejected) > 0
    ? Number((deliveriesApproved / (deliveriesApproved + deliveriesRejected)).toFixed(2))
    : 1.0;

  return {
    impressions,
    views,
    shortlists,
    invitations,
    acceptances,
    declines,
    deliveriesApproved,
    deliveriesRejected,
    acceptanceRate,
    deliveryPassRate,
    telemetrySource,
  };
}

/**
 * Retrieves interaction telemetry for a single creator.
 */
export async function getCreatorEventStats(creatorId: string): Promise<CreatorEventStats> {
  const batch = await getBatchCreatorEventStats([creatorId]);
  return batch.get(creatorId) || summarizeEventCounts({}, 'memory_buffer');
}

/**
 * Batched interaction telemetry retrieval: executes a single MongoDB aggregation
 * across all requested creators instead of N sequential per-creator queries.
 */
export async function getBatchCreatorEventStats(
  creatorIds: string[]
): Promise<Map<string, CreatorEventStats>> {
  const uniqueIds = Array.from(new Set(creatorIds.filter(Boolean)));
  const statsMap = new Map<string, CreatorEventStats>();
  if (uniqueIds.length === 0) return statsMap;

  const dbCountsByCreator = new Map<string, Record<string, number>>();
  try {
    const conn = await connectToDatabase();
    if (conn) {
      const grouped = await MarketplaceEventModel.aggregate([
        { $match: { creatorId: { $in: uniqueIds } } },
        {
          $group: {
            _id: { creatorId: '$creatorId', eventType: '$eventType' },
            count: { $sum: 1 },
          },
        },
      ]);

      for (const row of grouped) {
        const cid = row?._id?.creatorId;
        const etype = row?._id?.eventType;
        if (!cid || !etype) continue;
        const creatorCounts = dbCountsByCreator.get(cid) || {};
        creatorCounts[etype] = (creatorCounts[etype] || 0) + (row.count || 0);
        dbCountsByCreator.set(cid, creatorCounts);
      }
    }
  } catch {
    // Fall back cleanly to memory buffer
  }

  for (const cid of uniqueIds) {
    const dbCounts = dbCountsByCreator.get(cid);
    if (dbCounts && Object.keys(dbCounts).length > 0) {
      statsMap.set(cid, summarizeEventCounts(dbCounts, 'mongodb'));
    } else {
      const memCounts: Record<string, number> = {};
      for (const e of memoryEvents) {
        if (e.creatorId === cid && e.eventType) {
          memCounts[e.eventType] = (memCounts[e.eventType] || 0) + 1;
        }
      }
      statsMap.set(cid, summarizeEventCounts(memCounts, 'memory_buffer'));
    }
  }

  return statsMap;
}

/**
 * Helper for testing: Clears in-memory event buffers.
 */
export function clearMemoryEvents(): void {
  memoryEvents.length = 0;
  seenEventIds.clear();
}
