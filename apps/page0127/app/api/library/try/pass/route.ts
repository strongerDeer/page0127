import { NextResponse } from 'next/server';

import { getAdminUser } from '@/shared/lib/admin/assertAdmin';

import {
  readRoomTrialPass,
  ROOM_TRIAL_COOKIE,
} from '@/features/growing-library/api/roomTrialPass';

export async function POST(request: Request) {
  if (!(await getAdminUser())) return new NextResponse(null, { status: 404 });
  const candidate: unknown = await request.json().catch(() => null);
  const pass =
    candidate && typeof candidate === 'object' && 'pass' in candidate
      ? candidate.pass
      : null;
  const maxAge = readRoomTrialPass(pass);
  if (!maxAge || typeof pass !== 'string') {
    return new NextResponse(null, { status: 404 });
  }

  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(ROOM_TRIAL_COOKIE, pass, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/library/try',
    maxAge,
  });
  return response;
}
