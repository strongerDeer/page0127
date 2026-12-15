import { describe, expect, it } from 'vitest';

import {
  AUTH_ENTRY_PARAM,
  encodePendingAuthEntry,
  readPendingAuthEntry,
  resolveAuthEntry,
  withAuthEntry,
} from './authEntry';

describe('로그인 유도 위치', () => {
  it('공식 서재는 로그인 후 이동 주소 없이도 기록한다', () => {
    const url = new URL(
      withAuthEntry('/login', 'official_library_sticky'),
      'https://page0127.com'
    );
    expect(
      resolveAuthEntry(url.searchParams.get(AUTH_ENTRY_PARAM), null)
    ).toEqual({
      source: 'official_library_sticky',
      pagePath: '/page0127',
    });
  });

  it('필사 작품 선택과 복귀 경로는 보존하고 계측 값에는 쿼리를 넣지 않는다', () => {
    const next = '/typing/christmas-carol?lang=en#ranking';
    const url = new URL(
      withAuthEntry(
        `/login?next=${encodeURIComponent(next)}`,
        'typing_rank_login'
      ),
      'https://page0127.com'
    );
    expect(url.searchParams.get('next')).toBe(next);
    expect(
      resolveAuthEntry(url.searchParams.get(AUTH_ENTRY_PARAM), next)
    ).toEqual({
      source: 'typing_rank_login',
      pagePath: '/typing/christmas-carol',
    });
  });

  it.each([
    ['typing_rank_login', 'https://example.com/typing/little-prince'],
    ['typing_rank_login', '/books/add'],
    ['sentence_join', '/typing/little-prince'],
    ['in_app_notice', '/sentence'],
    [['sentence_join'], '/sentence'],
  ])('기록 대상이 아닌 유도 위치와 경로 조합을 무시한다', (source, next) => {
    expect(resolveAuthEntry(source, next)).toBeNull();
  });

  it('가입 출처는 인증을 통과한 같은 계정에서만 읽는다', () => {
    const entry = { source: 'sentence_join', pagePath: '/sentence' } as const;
    const pending = encodePendingAuthEntry('verified-member', entry);
    expect(readPendingAuthEntry(pending, 'verified-member')).toEqual(entry);
    expect(readPendingAuthEntry(pending, 'another-member')).toBeNull();
    expect(readPendingAuthEntry('%', 'verified-member')).toBeNull();
    expect(
      readPendingAuthEntry(
        encodePendingAuthEntry('verified-member', {
          ...entry,
          pagePath: '/settings',
        }),
        'verified-member'
      )
    ).toBeNull();
  });
});
