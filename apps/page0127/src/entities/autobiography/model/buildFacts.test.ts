import { describe, expect, it } from 'vitest';

import { buildAutobiographyFacts } from './buildFacts';
import { toAutobiographyContent } from './content';
import { checkAutobiographyGate, currentEditionYear } from './gate';

import type { AutobiographyBook } from './types';

let seq = 0;
const book = (over: Partial<AutobiographyBook>): AutobiographyBook => {
  seq += 1;
  return {
    id: `id-${seq}`,
    isbn: `isbn-${seq}`,
    title: `책 ${seq}`,
    author: '작가',
    category: '국내도서-소설/시/희곡',
    rating: 3,
    is_life_book: false,
    completed_date: '2024-01-01',
    completed_year: null,
    one_line_review: null,
    cover_image: null,
    provider_item_id: null,
    created_at: `2026-01-01T00:00:${String(seq).padStart(2, '0')}Z`,
    ...over,
  };
};

describe('buildAutobiographyFacts', () => {
  it('완독 책이 하나도 없으면 null', () => {
    expect(buildAutobiographyFacts([])).toBeNull();
    // 언제 읽었는지 모르는 책만 있어도 장을 만들 수 없다
    expect(
      buildAutobiographyFacts([
        book({ completed_date: null, completed_year: null }),
      ])
    ).toBeNull();
  });

  it('한 해 = 한 장, 읽은 순서대로 B1 부터 번호를 붙인다', () => {
    const facts = buildAutobiographyFacts([
      book({ title: '나중', completed_date: '2025-03-01' }),
      book({ title: '처음', completed_date: '2023-02-26' }),
      book({ title: '연도만', completed_date: null, completed_year: 2023 }),
      book({ title: '모름', completed_date: null, completed_year: null }),
    ])!;

    expect(facts.years.map((y) => y.year)).toEqual([2023, 2025]);
    // 연도만 아는 책은 그해 맨 끝
    expect(facts.books.map((b) => [b.key, b.title])).toEqual([
      ['B1', '처음'],
      ['B2', '연도만'],
      ['B3', '나중'],
    ]);
    expect(facts.books[0].monthDay).toBe('02.26');
    expect(facts.books[1].monthDay).toBeNull();
    expect(facts).toMatchObject({
      fromYear: 2023,
      toYear: 2025,
      totalCount: 3,
      undatedCount: 1,
    });
  });

  it('5점 비율·평균은 별점 남긴 책만 센다 — 평가 안 함(0)은 빼고, 3점은 진짜 별점으로 센다', () => {
    const facts = buildAutobiographyFacts([
      book({ rating: 5 }),
      book({ rating: 3 }),
      book({ rating: 3 }),
      book({ rating: 0 }),
      book({ rating: null, is_life_book: true }),
    ])!;
    const [year] = facts.years;

    expect(year.count).toBe(5);
    expect(year.ratedCount).toBe(3);
    expect(year.fiveShare).toBe(33);
    expect(year.averageRating).toBe(3.7);
    expect(year.lifeBookCount).toBe(1);
    // 인생책과 5점 책이 그해 눈에 띄는 책
    expect(year.highlightKeys).toEqual(['B1', 'B5']);
  });

  it('별점이 하나도 없는 해는 비율·평균이 null', () => {
    const [year] = buildAutobiographyFacts([book({ rating: 0 })])!.years;
    expect(year.fiveShare).toBeNull();
    expect(year.averageRating).toBeNull();
  });

  it('분야는 9칸으로 묶고 많은 순으로 비율을 낸다', () => {
    const [year] = buildAutobiographyFacts([
      book({ category: '국내도서-IT 모바일' }),
      book({ category: '국내도서>컴퓨터/모바일>프로그래밍' }),
      book({ category: '국내도서-에세이' }),
      book({ category: null }),
    ])!.years;

    expect(year.categories).toEqual([
      { category: '과학/IT', count: 2, share: 50 },
      { category: '기타', count: 1, share: 25 },
      { category: '에세이', count: 1, share: 25 },
    ]);
  });

  it('같은 ISBN 을 다시 읽으면 회독 번호와 별점 변화가 남는다', () => {
    const facts = buildAutobiographyFacts([
      book({
        isbn: 'moon',
        title: '모순',
        rating: 5,
        completed_date: '2024-10-12',
      }),
      book({
        isbn: 'moon',
        title: '모순',
        rating: 3,
        completed_date: '2026-02-05',
        one_line_review: '남주 찾기',
      }),
    ])!;

    expect(facts.books.map((b) => b.readingNumber)).toEqual([1, 2]);
    expect(facts.years.map((y) => y.rereadCount)).toEqual([0, 1]);
    expect(facts.years[1].reviewCount).toBe(1);
    expect(facts.rereads).toEqual([
      {
        title: '모순',
        author: '작가',
        readings: [
          { key: 'B1', year: 2024, rating: 5 },
          { key: 'B2', year: 2026, rating: 3 },
        ],
      },
    ]);
  });

  it('같은 작가의 서로 다른 책 2권 이상 — 지은이 표기 차이는 한 사람으로 본다, 재독은 한 권', () => {
    const facts = buildAutobiographyFacts([
      book({
        author: '송길영 (지은이)',
        rating: 5,
        completed_date: '2024-07-01',
      }),
      book({ author: '송길영', rating: 3, completed_date: '2024-12-01' }),
      book({ author: '송길영 저', rating: 1, completed_date: '2025-05-01' }),
      book({ isbn: 'x', author: '한강', completed_date: '2025-01-01' }),
      book({ isbn: 'x', author: '한강', completed_date: '2025-02-01' }),
    ])!;

    expect(facts.authors).toEqual([
      {
        author: '송길영',
        books: [
          { key: 'B1', title: expect.any(String), year: 2024, rating: 5 },
          { key: 'B2', title: expect.any(String), year: 2024, rating: 3 },
          { key: 'B5', title: expect.any(String), year: 2025, rating: 1 },
        ],
      },
    ]);
  });

  it('날짜를 아는 책으로 "책을 끝낸 달" 수를 센다', () => {
    const [year] = buildAutobiographyFacts([
      book({ completed_date: '2024-01-03' }),
      book({ completed_date: '2024-01-20' }),
      book({ completed_date: '2024-05-08' }),
      book({ completed_date: null, completed_year: 2024 }),
    ])!.years;
    expect(year.activeMonths).toBe(2);
  });
});

describe('toAutobiographyContent', () => {
  const facts = buildAutobiographyFacts([
    book({
      title: '피로사회',
      completed_date: '2023-02-26',
      is_life_book: true,
    }),
    book({
      title: '모던 리액트',
      completed_date: '2024-02-10',
      author: '김용찬',
    }),
    book({ title: '다른 책', completed_date: '2024-03-10', author: '김용찬' }),
  ])!;

  const valid = {
    title: '버티는 법에서 생각하는 법으로',
    lead: '끝까지 읽은 책을 읽은 순서대로 놓았어요.',
    chapters: [
      {
        year: 2024,
        title: '일 잘하는 법',
        paragraphs: ['문단 1', ' '],
        turning_point_key: 'B2',
        turning_point_note: '원리를 파는 책',
      },
      {
        year: 2023,
        title: '왜 힘든가',
        paragraphs: ['문단'],
        // 다른 해의 책은 전환점이 될 수 없다
        turning_point_key: 'B2',
        turning_point_note: '틀린 전환점',
      },
      { year: 1999, title: '지어낸 해', paragraphs: ['x'] },
    ],
    author_notes: [
      { author: '김용찬', note: '두 권 모두 끝까지' },
      { author: '없는 작가', note: 'x' },
    ],
    closing: '맺음',
  };

  it('장부에 있는 해만 장부 순서로, 전환점은 그해 책일 때만 남긴다', () => {
    const content = toAutobiographyContent(valid, facts)!;

    expect(content.chapters.map((c) => c.year)).toEqual([2023, 2024]);
    expect(content.chapters[0]).toMatchObject({
      turningPointKey: null,
      turningPointNote: null,
    });
    expect(content.chapters[1]).toMatchObject({
      turningPointKey: 'B2',
      paragraphs: ['문단 1'],
    });
    expect(content.authorNotes).toEqual([
      { author: '김용찬', note: '두 권 모두 끝까지' },
    ]);
  });

  it('제목이 없거나 장이 절반도 안 남으면 null — 빈 자서전을 저장하지 않는다', () => {
    expect(toAutobiographyContent({ ...valid, title: '' }, facts)).toBeNull();
    expect(
      toAutobiographyContent({ ...valid, chapters: [] }, facts)
    ).toBeNull();
    expect(toAutobiographyContent('x', facts)).toBeNull();
  });
});

describe('checkAutobiographyGate', () => {
  const years = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ year: 2020 + i }));

  it('처음엔 어드민만 연다', () => {
    expect(
      checkAutobiographyGate({
        isAdmin: false,
        facts: { totalCount: 200, years: years(4) } as never,
      })
    ).toEqual({ open: false, reason: 'not_admin' });
  });

  it('어드민이어도 60권·2년은 있어야 장이 나뉜다', () => {
    expect(
      checkAutobiographyGate({
        isAdmin: true,
        facts: { totalCount: 59, years: years(4) } as never,
      })
    ).toEqual({ open: false, reason: 'not_enough_books' });
    expect(
      checkAutobiographyGate({
        isAdmin: true,
        facts: { totalCount: 80, years: years(1) } as never,
      })
    ).toEqual({ open: false, reason: 'not_enough_years' });
    expect(
      checkAutobiographyGate({
        isAdmin: true,
        facts: { totalCount: 60, years: years(2) } as never,
      })
    ).toEqual({ open: true });
  });

  it('몇 년판인지는 KST 기준 — 12/31 15시(UTC)는 한국에선 새해', () => {
    expect(currentEditionYear(new Date('2026-12-31T14:59:00Z'))).toBe(2026);
    expect(currentEditionYear(new Date('2026-12-31T15:00:00Z'))).toBe(2027);
  });
});
