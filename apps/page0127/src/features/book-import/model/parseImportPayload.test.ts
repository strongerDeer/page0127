import { describe, expect, it } from 'vitest';

import { parseImportPayload } from './parseImportPayload';

const item = (patch: Record<string, unknown> = {}) => ({
  isbn: '9788936434120',
  status: 'completed',
  is_public: true,
  start_date: '2024-03-01',
  completed_date: '2024-03-05',
  completed_year: null,
  rating: 5,
  one_line_review: '좋았다',
  personal_memo: null,
  tags: null,
  is_life_book: false,
  spine_ok: true,
  ...patch,
});

describe('parseImportPayload', () => {
  it('올바른 본문은 그대로 통과한다', () => {
    expect(parseImportPayload([item()], 100)).toEqual([item()]);
  });

  it('인생책 값이 없는 이전 요청은 false, 불리언이 아니면 거절한다', () => {
    expect(
      parseImportPayload([item({ is_life_book: undefined })], 100)
    ).toEqual([item()]);
    expect(parseImportPayload([item({ is_life_book: 'true' })], 100)).toBe(
      null
    );
  });

  it('이전 요청에 시작일이 없어도 담는다', () => {
    expect(parseImportPayload([item({ start_date: undefined })], 100)).toEqual([
      item({ start_date: null }),
    ]);
  });

  it('메모의 공백과 줄바꿈을 보존하고 태그의 빈 값과 중복을 정리한다', () => {
    const memo = ' 첫 줄\n둘째 줄 ';
    const result = parseImportPayload(
      [item({ personal_memo: memo, tags: [' 소설 ', '', '소설', '2026년'] })],
      100
    );
    expect(result).toEqual([
      item({ personal_memo: memo, tags: ['소설', '2026년'] }),
    ]);
  });

  it('메모가 DB 한도를 넘으면 이모지를 쪼개지 않고 자른다', () => {
    const memo = '📚'.repeat(10_000);
    expect(
      parseImportPayload([item({ personal_memo: `${memo}끝` })], 1)
    ).toEqual([item({ personal_memo: memo })]);
  });

  it.each([false, undefined, null])(
    '공개 범위가 %s 이면 비공개로 담는다',
    (value) => {
      expect(parseImportPayload([item({ is_public: value })], 1)).toEqual([
        item({ is_public: false }),
      ]);
    }
  );

  it('같은 ISBN 이 두 번 오면 앞의 것만 남긴다', () => {
    const result = parseImportPayload([item(), item({ rating: 1 })], 100);
    expect(result).toHaveLength(1);
    expect(result![0].rating).toBe(5);
  });

  it.each([
    ['빈 배열', []],
    ['상한 초과', [item(), item({ isbn: '9788936434137' })]],
    ['ISBN 아님', [item({ isbn: 'K123' })]],
    ['모르는 상태', [item({ status: 'dropped' })]],
    ['공개 범위가 불리언이 아님', [item({ is_public: 'true' })]],
    ['날짜 형식', [item({ completed_date: '2024.3.5' })]],
    ['존재하지 않는 시작일', [item({ start_date: '2024-02-30' })]],
    ['별점 범위', [item({ rating: 10 })]],
    ['연도 범위', [item({ completed_year: 99 })]],
    ['메모가 문자열이 아님', [item({ personal_memo: 1 })]],
    ['태그가 배열이 아님', [item({ tags: '소설' })]],
    ['문자열이 아닌 태그', [item({ tags: ['소설', 1] })]],
  ])('%s → 거절', (_, books) => {
    expect(parseImportPayload(books, 1)).toBeNull();
  });

  it('spine_ok 는 true 일 때만 true 다', () => {
    expect(
      parseImportPayload([item({ spine_ok: 'yes' })], 1)![0].spine_ok
    ).toBe(false);
  });
});
