import { connectToDatabase } from '../mongodb';
import { CreatorModel } from '../models/Creator';
import { MOCK_CREATORS } from '../../data/mockData';
import { Creator } from '../../types';

export interface GetCreatorsOptions {
  fixtureCreators?: Creator[];
  mergeWithMock?: boolean;
  includeMockFallback?: boolean;
}

/**
 * Shared Creator Repository centralizing MongoDB retrieval with deterministic
 * mock fallback so routes and agent tools do not duplicate query logic.
 */
export async function getAllCreators(options: GetCreatorsOptions = {}): Promise<Creator[]> {
  const {
    fixtureCreators,
    mergeWithMock = false,
    includeMockFallback = true,
  } = options;

  if (fixtureCreators && fixtureCreators.length > 0) {
    return fixtureCreators;
  }

  let dbCreators: Creator[] = [];
  const conn = await connectToDatabase();
  if (conn) {
    try {
      const docs = await CreatorModel.find({}).lean();
      if (Array.isArray(docs) && docs.length > 0) {
        dbCreators = docs as unknown as Creator[];
      }
    } catch (err) {
      console.warn('CreatorRepository.getAllCreators warning:', err);
    }
  }

  if (mergeWithMock) {
    const merged = new Map<string, Creator>();
    for (const m of MOCK_CREATORS) {
      merged.set(m.id, m);
    }
    for (const d of dbCreators) {
      merged.set(d.id, d);
    }
    return Array.from(merged.values());
  }

  if (dbCreators.length > 0) {
    return dbCreators;
  }

  return includeMockFallback ? [...MOCK_CREATORS] : [];
}

/**
 * Looks up a single creator by ID from MongoDB first, falling back to seeded fixtures.
 */
export async function getCreatorById(
  creatorId: string,
  fixtureCreators?: Creator[]
): Promise<Creator | null> {
  if (!creatorId) return null;

  if (fixtureCreators && fixtureCreators.length > 0) {
    return fixtureCreators.find((c) => c.id === creatorId) || null;
  }

  const conn = await connectToDatabase();
  if (conn) {
    try {
      const doc = await CreatorModel.findOne({ id: creatorId }).lean();
      if (doc) return doc as unknown as Creator;
    } catch (err) {
      console.warn('CreatorRepository.getCreatorById warning:', err);
    }
  }

  return MOCK_CREATORS.find((c) => c.id === creatorId) || null;
}

/**
 * Batched lookup of multiple creators by ID in one MongoDB `$in` query.
 */
export async function getCreatorsByIds(
  creatorIds: string[],
  fixtureCreators?: Creator[]
): Promise<Map<string, Creator>> {
  const result = new Map<string, Creator>();
  const uniqueIds = Array.from(new Set(creatorIds.filter(Boolean)));
  if (uniqueIds.length === 0) return result;

  if (fixtureCreators && fixtureCreators.length > 0) {
    const wanted = new Set(uniqueIds);
    for (const c of fixtureCreators) {
      if (wanted.has(c.id)) result.set(c.id, c);
    }
    return result;
  }

  const conn = await connectToDatabase();
  if (conn) {
    try {
      const docs = await CreatorModel.find({ id: { $in: uniqueIds } }).lean();
      for (const doc of docs as unknown as Creator[]) {
        if (doc?.id) result.set(doc.id, doc);
      }
    } catch (err) {
      console.warn('CreatorRepository.getCreatorsByIds warning:', err);
    }
  }

  for (const id of uniqueIds) {
    if (!result.has(id)) {
      const mock = MOCK_CREATORS.find((m) => m.id === id);
      if (mock) result.set(id, mock);
    }
  }

  return result;
}
