import { afterEach, expect, it, vi } from 'vitest';

import { isReadingGptEnabled } from './readingRollout';

afterEach(() => {
  vi.unstubAllEnvs();
});

it('공지 기간에는 운영자 본인만 취향과 문장 연결을 쓰고 궁합은 기존 제공사를 유지한다', () => {
  vi.stubEnv('ADMIN_EMAILS', 'owner@example.com');
  const start = Date.parse('2027-01-08T15:00:00Z');
  for (const feature of ['taste', 'quotes', 'compatibility'] as const) {
    expect(isReadingGptEnabled(feature, 'owner@example.com', start - 1)).toBe(
      feature !== 'compatibility'
    );
    expect(isReadingGptEnabled(feature, 'reader@example.com', start - 1)).toBe(
      false
    );
    expect(isReadingGptEnabled(feature, undefined, start - 1)).toBe(false);
    expect(isReadingGptEnabled(feature, 'reader@example.com', start)).toBe(
      true
    );
  }
});
