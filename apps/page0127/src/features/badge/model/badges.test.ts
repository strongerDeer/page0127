import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { badgeLevels, computeBadges, normalizeAuthor } from './badges';
import { newlyEarnedBadges } from './newlyEarned';

import type { BadgeId, BadgeInput } from './badges';
import type { Book } from '@/entities/book';

const done = (date: string, overrides: Partial<Book> = {}) =>
  createTestBook({
    completed_date: date,
    created_at: `${date}T09:00:00Z`,
    ...overrides,
  });

const run = (books: Book[], extra: Partial<BadgeInput> = {}) =>
  computeBadges({
    books,
    readingGoal: null,
    firstTasteAnalysisAt: null,
    ...extra,
  });

const find = (books: Book[], id: BadgeId, extra?: Partial<BadgeInput>) =>
  run(books, extra).find((badge) => badge.id === id)!;

describe('computeBadges', () => {
  it('책이 없으면 아무 뱃지도 받지 않고, 책장은 첫 권까지 진행도를 보여 준다', () => {
    const badges = run([]);
    expect(badges.every((badge) => !badge.earned)).toBe(true);
    expect(badges.find((b) => b.id === 'shelf')!.progress).toEqual({
      current: 0,
      target: 1,
    });
  });

  describe('책장 (성장)', () => {
    it('10권째 완독에서 3단계가 되고, 그 10번째 책으로 받는다', () => {
      const books = Array.from({ length: 12 }, (_, i) =>
        done(`2026-01-${String(i + 1).padStart(2, '0')}`, {
          title: `책${i + 1}`,
        })
      );
      const shelf = find(books, 'shelf');
      expect(shelf.level).toBe(3);
      expect(shelf.book?.title).toBe('책10');
      expect(shelf.earnedAt).toBe('2026-01-10');
      expect(shelf.progress).toEqual({ current: 12, target: 25 });
    });

    it('재독은 한 권으로 센다', () => {
      const isbn = 'same';
      const books = [
        done('2026-01-01', { isbn }),
        done('2026-02-01', { isbn, read_count: 2 }),
      ];
      expect(find(books, 'shelf').progress).toEqual({ current: 1, target: 5 });
    });

    it('읽는 중·읽고 싶은 책은 세지 않는다', () => {
      const books = [
        createTestBook({ status: 'reading' }),
        createTestBook({ status: 'want_to_read' }),
      ];
      expect(find(books, 'shelf').earned).toBe(false);
    });
  });

  it('넓은 시야: 분류 불명은 빼고 서로 다른 분야 3개에서 받는다', () => {
    const books = [
      done('2026-01-01', { category: '국내도서>소설/시/희곡>한국소설' }),
      done('2026-01-02', { category: '국내도서>인문학>철학' }),
      done('2026-01-03', { category: null }),
      done('2026-01-04', {
        category: '국내도서>과학>물리학',
        title: '세 번째',
      }),
    ];
    const wide = find(books, 'wide-view');
    expect(wide.level).toBe(2);
    expect(wide.book?.title).toBe('세 번째');
  });

  it('단숨에: 시작일과 완독일이 같아야 하고, 시작일이 없으면 받지 않는다', () => {
    expect(find([done('2026-03-01')], 'one-sitting').earned).toBe(false);
    expect(
      find([done('2026-03-01', { start_date: '2026-03-01' })], 'one-sitting')
        .earned
    ).toBe(true);
  });

  it('작가 덕질: 역할 표기가 달라도 같은 작가 3권이면 받는다', () => {
    const books = [
      done('2026-01-01', { author: '헤르만 헤세 (지은이), 전영애 (옮긴이)' }),
      done('2026-01-02', { author: '헤르만 헤세' }),
      done('2026-01-03', { author: '헤르만 헤세 (지은이)', title: '싯다르타' }),
    ];
    const fan = find(books, 'author-fan');
    expect(fan.earned).toBe(true);
    expect(fan.book?.title).toBe('싯다르타');
    expect(find(books.slice(0, 2), 'author-fan').progress).toEqual({
      current: 2,
      target: 3,
    });
  });

  it('드디어!: 등록하고 1년 뒤 완독해야 한다 (지난 책을 오늘 등록한 건 아니다)', () => {
    const late = createTestBook({
      created_at: '2025-01-01T00:00:00Z',
      completed_date: '2026-02-01',
    });
    const backfilled = createTestBook({
      created_at: '2026-10-21T00:00:00Z',
      completed_date: '2020-01-01',
    });
    expect(find([late], 'finally').earned).toBe(true);
    expect(find([backfilled], 'finally').earned).toBe(false);
  });

  it('약속 지킴: 목표 해의 완독이 목표 권수를 채운 날 받는다', () => {
    const books = [
      done('2025-12-31'),
      done('2026-01-05'),
      done('2026-02-05', { title: '두 번째' }),
    ];
    const goal = find(books, 'goal-kept', {
      readingGoal: { year: 2026, target: 2 },
    });
    expect(goal.earnedAt).toBe('2026-02-05');
    expect(goal.book?.title).toBe('두 번째');
    expect(
      find(books, 'goal-kept', { readingGoal: { year: 2026, target: 3 } })
        .earned
    ).toBe(false);
  });

  it('나를 알다: 첫 취향 분석 시각으로 받고 책은 없다', () => {
    const badge = find([], 'know-yourself', {
      firstTasteAnalysisAt: '2026-05-01T10:00:00Z',
    });
    expect(badge.earned).toBe(true);
    expect(badge.book).toBeNull();
  });

  it('히든: 0127·새해·더블 피니시·솔직한 독자', () => {
    const books = [
      done('2026-01-27', { title: '0127책' }),
      done('2026-01-01'),
      done('2026-03-03', { rating: 1 }),
      done('2026-03-03'),
    ];
    const badges = run(books);
    const earned = new Set(badges.filter((b) => b.earned).map((b) => b.id));
    expect(earned).toEqual(
      new Set([
        'shelf',
        'fiction',
        'day-0127',
        'new-year',
        'double-finish',
        'honest',
        'book-about-books',
      ])
    );
    expect(badges.find((b) => b.id === 'day-0127')!.book?.title).toBe('0127책');
  });

  it('더블 피니시: 같은 책 회독 두 번은 두 권이 아니다', () => {
    const isbn = 'same';
    const books = [
      done('2026-03-03', { isbn }),
      done('2026-03-03', { isbn, read_count: 2 }),
    ];
    expect(find(books, 'double-finish').earned).toBe(false);
  });

  it('신간 사냥꾼: 출간 후 한 달 안, 출간 전 날짜는 아니다', () => {
    expect(
      find([done('2026-05-20', { pub_date: '2026-05-01' })], 'new-release')
        .earned
    ).toBe(true);
    expect(
      find([done('2026-08-20', { pub_date: '2026-05-01' })], 'new-release')
        .earned
    ).toBe(false);
  });
});

describe('normalizeAuthor', () => {
  it('첫 사람만, 역할 표기를 떼고 돌려준다', () => {
    expect(normalizeAuthor('한강 (지은이)')).toBe('한강');
    expect(normalizeAuthor('A, B')).toBe('A');
    expect(normalizeAuthor('  ')).toBeNull();
    expect(normalizeAuthor(null)).toBeNull();
  });
});

describe('회독과 성장 단계 회귀', () => {
  it('저장 회독 수가 모두 1이어도 두 번째 완독에서 재독 배지를 받는다', () => {
    const books = [
      done('2025-01-01', { id: 'first', isbn: 'same', read_count: 1 }),
      done('2026-01-01', { id: 'second', isbn: 'same', read_count: 1 }),
    ];
    expect(find(books, 'reread')).toMatchObject({
      earned: true,
      earnedAt: '2026-01-01',
      book: { id: 'second' },
    });
    expect(find(books, 'worn-out').earned).toBe(false);
    expect(
      find(
        [
          ...books,
          done('2026-02-01', { id: 'third', isbn: 'same', read_count: 1 }),
        ],
        'worn-out'
      )
    ).toMatchObject({ earned: true, book: { id: 'third' } });
  });
  it('읽는 중인 재독이나 같은 행의 중복 입력을 완독 횟수에 더하지 않는다', () => {
    const first = done('2026-01-01', {
      id: 'first',
      isbn: 'same',
      read_count: 1,
    });
    expect(find([first, first], 'reread').earned).toBe(false);
    expect(
      find(
        [
          first,
          createTestBook({
            id: 'reading',
            isbn: 'same',
            read_count: 2,
            status: 'reading',
          }),
        ],
        'reread'
      ).earned
    ).toBe(false);
  });
  it('ISBN 없는 서로 다른 책과 다른 사람의 기록을 재독으로 합치지 않는다', () => {
    expect(
      find(
        [done('2026-01-01', { isbn: '' }), done('2026-02-01', { isbn: '' })],
        'reread'
      ).earned
    ).toBe(false);
    expect(
      find(
        [
          done('2026-01-01', { isbn: 'same', user_id: 'a' }),
          done('2026-02-01', { isbn: 'same', user_id: 'b' }),
        ],
        'reread'
      ).earned
    ).toBe(false);
  });
  it('성장은 최고 달성 단계 하나와 다음 단계 진행도를 표시한다', () => {
    const books = Array.from({ length: 12 }, (_, i) =>
      done(`2026-01-${String(i + 1).padStart(2, '0')}`, {
        id: `b${i}`,
        isbn: `isbn${i}`,
      })
    );
    const badges = computeBadges({
      books,
      readingGoal: null,
      firstTasteAnalysisAt: null,
    });
    expect(badges).toHaveLength(33);
    const shelf = badges.filter((b) => b.id === 'shelf');
    expect(shelf).toHaveLength(1);
    expect(shelf[0]).toMatchObject({
      level: 3,
      earned: true,
      earnedAt: '2026-01-10',
      book: { id: 'b9' },
      progress: { current: 12, target: 25 },
    });
  });
});

describe('확장 배지 조건', () => {
  it.each([
    [3, 1, 10],
    [10, 2, 30],
    [30, 3, 50],
    [50, 4, 100],
    [100, 5, 200],
    [200, 6, 300],
    [300, 7, null],
  ])(
    '만화 %i권 경계에서 %i단계를 과거 완독일로 달성한다',
    (target, level, next) => {
      const books = Array.from({ length: target }, (_, index) =>
        done(
          new Date(Date.UTC(2022, 0, index + 1)).toISOString().slice(0, 10),
          {
            category: '국내도서>만화>시리즈',
            title: `은하 모험 ${index + 1}권`,
          }
        )
      );
      const last = books.at(-1)!;
      const before = find(books.slice(0, -1), 'comics');
      expect(before.level).toBe(level - 1);
      expect(before.progress).toEqual({ current: target - 1, target });

      const badge = find(books.toReversed(), 'comics');
      const evidence = { id: last.id, title: last.title };
      expect(badge).toMatchObject({
        level,
        earned: true,
        earnedAt: last.completed_date,
        book: evidence,
        progress: next === null ? null : { current: target, target: next },
      });
      expect(newlyEarnedBadges([before], [badge])).toEqual([badge]);
      expect(badge.stages?.[level - 1]).toEqual({
        value: target,
        earnedAt: last.completed_date,
        book: evidence,
      });
    }
  );

  it('만화만 100권 이후 단계가 있다', () => {
    expect(badgeLevels('comics')).toEqual([3, 10, 30, 50, 100, 200, 300]);
    expect(badgeLevels('fiction')).toEqual([3, 10, 30, 50, 100]);

    const books = Array.from({ length: 200 }, () =>
      createTestBook({ category: '소설' })
    );
    expect(find(books, 'fiction')).toMatchObject({ level: 5, progress: null });
  });

  it('넓은 시야는 여덟 분야로 마지막 단계를 달성한다', () => {
    const books = [
      '소설',
      '에세이',
      '인문학',
      '사회/역사',
      '과학',
      '경제',
      '자기계발',
      '예술',
    ].map((category, index) => done(`2026-01-0${index + 1}`, { category }));

    const badge = find(books, 'wide-view');
    expect(badge).toMatchObject({ level: 5, earned: true, progress: null });
    expect(badge.stages?.map((stage) => stage.value)).toEqual([2, 3, 5, 7, 8]);
    expect(
      find([...books, done('2026-01-09', { category: '만화' })], 'wide-view')
    ).toEqual(badge);
  });

  it('분야는 완독한 서로 다른 책만 세고, 재독·미분류는 깊이와 넓이에 중복 합산하지 않는다', () => {
    const books = [
      done('2026-01-01', { isbn: 'a', category: '과학' }),
      done('2026-01-02', { isbn: 'a', category: '과학' }),
      done('2026-01-03', { isbn: 'b', category: '과학' }),
      done('2026-01-04', { isbn: 'c', category: '과학', status: 'reading' }),
      done('2026-01-05', { category: null }),
    ];
    expect(find(books, 'science')).toMatchObject({
      earned: false,
      progress: { current: 2, target: 3 },
    });
    const next = [
      ...books,
      done('2026-02-01', { isbn: 'c', category: '과학' }),
    ];
    expect(find(next, 'science')).toMatchObject({
      earned: true,
      earnedAt: '2026-02-01',
      level: 1,
    });
    expect(find(next, 'wide-view')).toMatchObject({
      earned: false,
      progress: { current: 1, target: 2 },
    });
  });

  it('고전 분류는 소급 인정하고 일반 제목·재판 출간일로 추측하지 않는다', () => {
    expect(
      find(
        [
          done('2026-01-01', {
            title: '고전 읽기',
            category: '에세이',
            pub_date: '1900-01-01',
          }),
        ],
        'classics'
      ).earned
    ).toBe(false);
    const classics = Array.from({ length: 5 }, (_, i) =>
      done(`2026-02-0${i + 1}`, {
        category: '국내도서>고전>서양고전문학',
        isbn: `classic-${i}`,
      })
    );
    const result = find(
      [...classics, { ...classics[0]!, id: 'reread' }],
      'classics'
    );
    expect(result).toMatchObject({
      earned: true,
      level: 2,
      earnedAt: '2026-02-05',
      progress: { current: 5, target: 10 },
    });
    expect(result.stages?.map((stage) => stage.earnedAt)).toEqual([
      '2026-02-01',
      '2026-02-05',
      null,
      null,
      null,
    ]);
  });

  it('케미는 완료된 분석 근거가 있을 때만 받고 책 근거를 만들지 않는다', () => {
    expect(find([], 'compatibility').earned).toBe(false);
    expect(
      find([], 'compatibility', {
        activity: {
          firstTasteAnalysisAt: null,
          firstCompatibilityAt: '2026-10-25T00:00:00Z',
          visitCount: 0,
          visitMilestones: [],
        },
      })
    ).toMatchObject({
      earned: true,
      earnedAt: '2026-10-25T00:00:00Z',
      book: null,
    });
  });

  it('방문 단계는 서버가 계산한 누적일과 획득일을 사용하고 방문자는 진행률을 노출하지 않는다', () => {
    const activity = {
      firstTasteAnalysisAt: null,
      firstCompatibilityAt: null,
      visitCount: 32,
      visitMilestones: [
        { target: 7, at: '2026-08-03' },
        { target: 30, at: '2026-10-24' },
      ],
    };
    const owner = find([], 'regular', { activity });
    const visitor = find([], 'regular', {
      activity: { ...activity, visitCount: null },
    });
    expect(owner).toMatchObject({
      earned: true,
      level: 2,
      earnedAt: '2026-10-24',
      progress: { current: 32, target: 100 },
    });
    expect(visitor).toMatchObject({
      earned: true,
      level: 2,
      earnedAt: owner.earnedAt,
      progress: null,
    });
    expect(visitor.stages).toEqual(owner.stages);
  });

  it('최고 단계에서 다음 진행률을 없애고 전체 단계의 획득 근거를 보존한다', () => {
    const books = Array.from({ length: 1000 }, (_, i) =>
      done('2026-10-25', { isbn: `book-${i}` })
    );
    const shelf = find(books, 'shelf');
    expect(shelf).toMatchObject({ level: 10, earned: true, progress: null });
    expect(shelf.stages).toHaveLength(10);
    expect(
      shelf.stages?.every((stage) => stage.earnedAt === '2026-10-25')
    ).toBe(true);
  });
});
