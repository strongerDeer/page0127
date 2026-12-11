import { describe, expect, it } from 'vitest';

import { toCarryOver } from './carryOver';

/**
 * 연속 등록: "한 권 더 기록"으로 연 다음 폼에 직전 책의 상태·완독일을 채운다.
 * 2026-12-11 운영 회원이 나루토를 한 권씩 담은 뒤 완독일(기본값 오늘)을 권마다 다시 고쳤다.
 */
describe('toCarryOver', () => {
  it('완독이면 상태·완독일·공개 설정을 넘긴다', () => {
    expect(
      toCarryOver({
        status: 'completed',
        completed_date: '2024-03-05',
        completed_year: null,
        rating: 5,
        one_line_review: '좋았다',
        tags: ['만화'],
        is_public: false,
      })
    ).toEqual({
      status: 'completed',
      completed_date: '2024-03-05',
      completed_year: null,
      is_public: false,
    });
  });

  it('연도만 고른 완독은 연도를 넘긴다', () => {
    expect(
      toCarryOver({
        status: 'completed',
        completed_date: null,
        completed_year: 2019,
      })
    ).toMatchObject({ completed_date: null, completed_year: 2019 });
  });

  it("'잘 모르겠어요'로 담았으면 다음 폼도 모름으로 — 둘 다 null", () => {
    expect(
      toCarryOver({
        status: 'completed',
        completed_date: null,
        completed_year: null,
      })
    ).toMatchObject({ completed_date: null, completed_year: null });
  });

  it('별점·한줄평·메모·태그는 책마다 다르니 넘기지 않는다', () => {
    const carried = toCarryOver({
      status: 'completed',
      completed_date: '2024-03-05',
      rating: 4,
      one_line_review: 'x',
      personal_memo: 'y',
      tags: ['z'],
      is_life_book: true,
    });
    expect(carried).not.toHaveProperty('rating');
    expect(carried).not.toHaveProperty('one_line_review');
    expect(carried).not.toHaveProperty('personal_memo');
    expect(carried).not.toHaveProperty('tags');
    expect(carried).not.toHaveProperty('is_life_book');
  });

  it('완독이 아니면 완독일은 넘기지 않는다', () => {
    expect(
      toCarryOver({ status: 'reading', completed_date: '2024-03-05' })
    ).toEqual({
      status: 'reading',
      completed_date: null,
      completed_year: null,
      is_public: true,
    });
  });

  it('공개 설정을 안 건드렸으면 기본값(공개)', () => {
    expect(toCarryOver({ status: 'completed' }).is_public).toBe(true);
  });
});
