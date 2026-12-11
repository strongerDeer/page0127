import { describe, expect, it } from 'vitest';

import { afterSave } from './afterSave';

/**
 * 등록이 끝난 뒤 어디로 갈지.
 * - card: 결과 카드("N번째 책" / "책상에 올려뒀어요") → 한 권 더 기록
 * - search: 연속 등록 모드 — 카드 없이 토스트만, 바로 검색 결과로
 * - library: 자라는 서재에서 왔으면 서재로 돌아가 선반에 놓이는 모습을 본다
 */
describe('afterSave', () => {
  it('기본은 결과 카드 — 완독 축하 순간은 그대로', () => {
    expect(
      afterSave({
        continuous: false,
        fromGrowingLibrary: false,
        status: 'completed',
      })
    ).toBe('card');
  });

  it('읽는 중도 결과 카드 — 이어서 담을 수 있게', () => {
    expect(
      afterSave({
        continuous: false,
        fromGrowingLibrary: false,
        status: 'reading',
      })
    ).toBe('card');
  });

  it('연속 등록 모드면 상태와 상관없이 바로 검색 결과로', () => {
    expect(
      afterSave({
        continuous: true,
        fromGrowingLibrary: false,
        status: 'completed',
      })
    ).toBe('search');
    expect(
      afterSave({
        continuous: true,
        fromGrowingLibrary: false,
        status: 'want_to_read',
      })
    ).toBe('search');
  });

  it('자라는 서재에서 온 완독은 카드(선반 모션은 카드 다음) — 연속 등록보다 우선', () => {
    expect(
      afterSave({
        continuous: true,
        fromGrowingLibrary: true,
        status: 'completed',
      })
    ).toBe('card');
  });

  it('자라는 서재에서 온 읽는 중·읽고 싶은 책은 서재로', () => {
    expect(
      afterSave({
        continuous: true,
        fromGrowingLibrary: true,
        status: 'reading',
      })
    ).toBe('library');
    expect(
      afterSave({
        continuous: false,
        fromGrowingLibrary: true,
        status: 'want_to_read',
      })
    ).toBe('library');
  });
});
