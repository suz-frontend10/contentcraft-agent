import { NextRequest, NextResponse } from 'next/server';
import { invalidateSessionAsync } from '@/lib/userStore';

export async function POST(req: NextRequest) {
  try {
    const sessionToken = req.cookies.get('gencraft_session')?.value;
    if (sessionToken) {
      await invalidateSessionAsync(sessionToken);
    }

    const response = NextResponse.json({ success: true, message: 'Logged out successfully.' });
    response.cookies.set('gencraft_session', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error logging out' }, { status: 500 });
  }
}
