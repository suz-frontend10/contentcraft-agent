import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '../serverAuth';
import { UserAccount } from '../../types';
import { checkAgentRateLimit } from './security';

export type BrandAuthResult =
  | { ok: true; user: UserAccount }
  | { ok: false; response: NextResponse };

export async function requireBrandAgentAccess(req: NextRequest): Promise<BrandAuthResult> {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Brand authentication required to access Campaign Agent.',
          },
        },
        { status: 401 }
      ),
    };
  }

  if (user.role !== 'brand') {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Campaign Agent is available to Brand accounts only.',
          },
        },
        { status: 403 }
      ),
    };
  }

  const rl = checkAgentRateLimit(`agent:${user.id}`);
  if (!rl.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: `Too many Campaign Agent requests. Retry in ${rl.retryAfterSeconds}s.`,
          },
        },
        { status: 429 }
      ),
    };
  }

  return { ok: true, user };
}
