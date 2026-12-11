import { createHmac, timingSafeEqual } from 'node:crypto';

import 'server-only';

export const ROOM_TRIAL_COOKIE = 'page0127_room_trial_pass';
export const ROOM_TRIAL_PASS_SECONDS = 20 * 60;

const signature = (key: string, expiry: number) =>
  createHmac('sha256', key)
    .update(`page0127:private-room-trial:${expiry}`)
    .digest();

export const createRoomTrialPass = (
  key = process.env.SUPABASE_SERVICE_ROLE_KEY,
  now = Math.floor(Date.now() / 1000)
) => {
  if (!key) return null;
  const expiry = now + ROOM_TRIAL_PASS_SECONDS;
  return `${expiry}.${signature(key, expiry).toString('hex')}`;
};

export const readRoomTrialPass = (
  value: unknown,
  key = process.env.SUPABASE_SERVICE_ROLE_KEY,
  now = Math.floor(Date.now() / 1000)
) => {
  if (typeof value !== 'string' || !key) return null;
  const match = /^(\d{10})\.([\da-f]{64})$/.exec(value);
  if (!match) return null;
  const expiry = Number(match[1]);
  if (expiry <= now || expiry - now > ROOM_TRIAL_PASS_SECONDS) return null;

  return timingSafeEqual(Buffer.from(match[2], 'hex'), signature(key, expiry))
    ? expiry - now
    : null;
};
