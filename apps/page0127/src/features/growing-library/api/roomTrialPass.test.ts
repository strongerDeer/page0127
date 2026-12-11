import { describe, expect, it, vi } from 'vitest';

import {
  createRoomTrialPass,
  readRoomTrialPass,
  ROOM_TRIAL_PASS_SECONDS,
} from './roomTrialPass';

vi.mock('server-only', () => ({}));

describe('private room trial pass', () => {
  const now = 1796976000;
  const key = 'test-key';

  it('accepts a test pass within its short validity window', () => {
    const pass = createRoomTrialPass(key, now);
    expect(readRoomTrialPass(pass, key, now + 10)).toBe(
      ROOM_TRIAL_PASS_SECONDS - 10
    );
  });

  it('rejects a missing, tampered, expired or out-of-window pass', () => {
    const pass = createRoomTrialPass(key, now)!;
    expect(readRoomTrialPass(null, key, now)).toBeNull();
    expect(readRoomTrialPass(pass, 'different-key', now)).toBeNull();
    expect(
      readRoomTrialPass(pass, key, now + ROOM_TRIAL_PASS_SECONDS)
    ).toBeNull();
    expect(readRoomTrialPass(pass, key, now - 1)).toBeNull();
  });
});
