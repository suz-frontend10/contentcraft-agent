import { NextRequest } from 'next/server';
import { getSessionUserIdAsync, getUserByIdAsync, getUserById } from './userStore';
import { UserAccount } from '../types';

/**
 * Resolves the authenticated user from request session cookie or headers.
 * Safe for both browser sessions and programmatic automated API tests.
 */
export async function getAuthenticatedUser(req: NextRequest): Promise<UserAccount | null> {
  try {
    // 1. Check session cookie (MongoDB-backed hashed session + expiry/revocation check)
    const sessionToken = req.cookies.get('gencraft_session')?.value;
    if (sessionToken) {
      const sessionUserId = await getSessionUserIdAsync(sessionToken);
      if (sessionUserId) {
        const user = await getUserByIdAsync(sessionUserId);
        if (user) return user;
        const syncUser = getUserById(sessionUserId);
        if (syncUser) return syncUser;
      }
    }

    // 2. Check Authorization Bearer header
    const authHeader = req.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const tokenOrId = authHeader.substring(7).trim();
      const sessionUserId = await getSessionUserIdAsync(tokenOrId);
      if (sessionUserId) {
        const user = await getUserByIdAsync(sessionUserId);
        if (user) return user;
        const syncUser = getUserById(sessionUserId);
        if (syncUser) return syncUser;
      }
      // Allow direct ID Bearer token only in non-production automated tests
      if (process.env.NODE_ENV !== 'production' && process.env.DISABLE_DEV_HEADER_AUTH !== 'true') {
        const user = await getUserByIdAsync(tokenOrId);
        if (user) return user;
        const syncUser = getUserById(tokenOrId);
        if (syncUser) return syncUser;
      }
    }

    // 3. Check x-user-id header (strictly restricted to non-production test/proxy context)
    const headerUserId = req.headers.get('x-user-id');
    if (headerUserId && process.env.NODE_ENV !== 'production' && process.env.DISABLE_DEV_HEADER_AUTH !== 'true') {
      const user = await getUserByIdAsync(headerUserId);
      if (user) return user;
      const syncUser = getUserById(headerUserId);
      if (syncUser) return syncUser;

      // If user id is a creator ID like 'creator-1' or 'creator-2' in tests
      return {
        id: headerUserId,
        name: headerUserId,
        email: `${headerUserId}@gencraft.ai`,
        role: headerUserId.startsWith('user-brand') ? 'brand' : 'creator',
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(headerUserId)}`,
        handle: `@${headerUserId}`,
        isVerified: true,
      };
    }

    return null;
  } catch (err) {
    console.warn('Error resolving authenticated user in serverAuth:', err);
    return null;
  }
}

/**
 * Validates server authentication and returns structured auth status.
 */
export async function verifyServerAuth(req: NextRequest): Promise<{ isAuthenticated: boolean; user: UserAccount | null }> {
  const user = await getAuthenticatedUser(req);
  return {
    isAuthenticated: !!user,
    user,
  };
}

/**
 * Enforces that caller is authenticated and authorized to mutate the given creator's profile/portfolio.
 */
export async function verifyCreatorOwnership(
  req: NextRequest, 
  targetCreatorId: string
): Promise<{ authorized: boolean; user?: UserAccount; error?: string }> {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return {
      authorized: false,
      error: 'Authentication required. Please sign in to perform this action.'
    };
  }

  // Admin / system bypass if applicable
  if (user.role === 'brand') {
    return {
      authorized: false,
      user,
      error: 'Forbidden: Brands cannot modify creator profiles or portfolio assets.'
    };
  }

  // Ownership verification: user's ID must match target creator ID
  if (user.id !== targetCreatorId) {
    return {
      authorized: false,
      user,
      error: `Forbidden: You do not have permission to modify creator "${targetCreatorId}".`
    };
  }

  return { authorized: true, user };
}

/**
 * Checks whether an authenticated user is a direct participant (Brand or Creator) in an engagement.
 */
export function isEngagementParticipant(
  user: UserAccount,
  engagement: { brandId?: string; creatorId?: string }
): boolean {
  const creatorProfileId = (user as any).creatorProfileId;
  return (
    engagement.brandId === user.id ||
    engagement.creatorId === user.id ||
    (Boolean(creatorProfileId) && engagement.creatorId === creatorProfileId)
  );
}
