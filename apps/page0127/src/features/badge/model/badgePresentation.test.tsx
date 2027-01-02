import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import {
  recentRoomBadges,
  roomBadgeReason,
} from '@/features/growing-library/model/roomBadge';

import { BadgeCollection } from '../ui/BadgeCollection';
import { BadgeMedal } from '../ui/BadgeMedal';
import { BadgeSummary } from '../ui/BadgeSummary';
import { getBadgeEvidence } from './badgeEvidence';
import {
  badgeLevelColor,
  badgeLevelValue,
  badgePresentation,
  badgeProgressLabel,
  badgeProgressPercent,
} from './badgePresentation';
import { computeBadges, SHELF_LEVELS, WIDE_VIEW_LEVELS } from './badges';
import { newlyEarnedBadges } from './newlyEarned';

const input = { books: [], readingGoal: null, firstTasteAnalysisAt: null };
const badges = computeBadges(input);

describe('배지 표지와 공개 범위', () => {
  it('서재 요약과 전체 목록은 성장 단계를 중복해서 세지 않고 종류로 센다', () => {
    const props = {
      ...input,
      firstTasteAnalysisAt: '2026-10-24T00:00:00Z',
      username: 'reader',
      isOwner: true,
    };
    const collection = renderToStaticMarkup(<BadgeCollection {...props} />);
    const summary = renderToStaticMarkup(<BadgeSummary {...props} />);
    expect(collection).toContain('전체 33종 중 1종 획득');
    expect(summary).toContain('1 / 33종');
  });

  it('성장 묶음의 뒷표지는 획득 개수를 늘리지 않고 단계별 색상을 구분한다', () => {
    const props = {
      ...input,
      books: Array.from({ length: 12 }, () => createTestBook()),
      username: 'reader',
      isOwner: true,
    };
    const collection = renderToStaticMarkup(<BadgeCollection {...props} />);
    const earned = computeBadges(props).filter((badge) => badge.earned).length;
    expect(collection).toContain(`전체 33종 중 ${earned}종 획득`);
    expect(collection).toContain('data-badge-stack="2"');
    expect(
      new Set(
        SHELF_LEVELS.map(
          (_, index) => badgeLevelColor('shelf', index + 1)?.paper
        )
      ).size
    ).toBe(SHELF_LEVELS.length);
  });

  it('비밀 배지는 이름·ID·조건·진행도를 공통 표지로 감춘다', () => {
    for (const badge of badges.filter((b) => b.kind === 'hidden')) {
      const presentation = badgePresentation(badge);
      expect(presentation.title).toBe('비밀의 책');
      expect(presentation.cover).toBe('unwritten');
      expect(presentation.hint).toBeTruthy();
      if (badge.id === 'day-0127') expect(presentation.hint).toBe('0127');
      expect(
        badgeProgressLabel({ ...badge, progress: { current: 1, target: 2 } })
      ).toBeNull();
      const html = renderToStaticMarkup(<BadgeMedal badge={badge} size={84} />);
      expect(html).not.toContain(badge.name);
      expect(html).not.toContain(`data-cover="${badge.id}"`);
      expect(html).toContain('data-cover="unwritten"');
    }
  });

  it('받은 33종은 각자의 표지와 제목을 사용한다', () => {
    for (const badge of badges) {
      const earned = { ...badge, earned: true, level: 1 };
      expect(badgePresentation(earned).cover).toBe(badge.id);
      expect(badgePresentation(earned).title).toContain(badge.name);
      expect(
        renderToStaticMarkup(<BadgeMedal badge={earned} size={84} />)
      ).toContain(`data-cover="${badge.id}"`);
    }
  });

  it('성장 단계의 기준 숫자와 진행 단위를 구분한다', () => {
    for (const [id, levels] of [
      ['shelf', SHELF_LEVELS],
      ['wide-view', WIDE_VIEW_LEVELS],
    ] as const) {
      const badge = badges.find((b) => b.id === id)!;
      levels.forEach((value, index) =>
        expect(badgeLevelValue({ ...badge, level: index + 1 })).toBe(value)
      );
      expect(badgeLevelValue({ ...badge, level: 0 })).toBe(levels[0]);
    }
    expect(
      badgeProgressLabel({
        ...badges[0]!,
        progress: { current: 156, target: 200 },
      })
    ).toBe('156 / 200권');
    expect(
      badgeProgressLabel({ ...badges[1]!, progress: { current: 8, target: 9 } })
    ).toBe('8 / 9분야');
    expect(
      badgeProgressPercent({
        ...badges[0]!,
        progress: { current: 2, target: 0 },
      })
    ).toBe(0);
    expect(
      badgeProgressPercent({
        ...badges[0]!,
        progress: { current: 5, target: 2 },
      })
    ).toBe(100);
  });

  it('만화·웹툰 완독에서 배지 알림과 근거가 생기고 두 서재에 표시된다', () => {
    const first = createTestBook({
      category: '국내도서>예술/대중문화>만화',
      completed_date: '2024-01-01',
      title: '은하 모험 1권',
    });
    const second = createTestBook({
      category: '국내도서-만화',
      completed_date: '2024-01-02',
      title: '은하 모험 2권',
    });
    const last = createTestBook({
      category: '국내도서-웹툰',
      completed_date: '2024-01-07',
      title: '은하 모험 3권',
    });
    const privateBook = createTestBook({
      category: '웹툰',
      title: '비공개 웹툰',
      is_public: false,
    });
    const before = {
      ...input,
      books: [
        first,
        second,
        createTestBook({
          category: '만화',
          isbn: first.isbn,
          completed_date: '2024-01-03',
        }),
        createTestBook({ category: '웹툰', status: 'reading' }),
        createTestBook({ category: '만화', status: 'want_to_read' }),
        createTestBook({ category: '예술/생활' }),
      ],
    };
    const withPrivate = { ...before, books: [...before.books, privateBook] };
    const after = { ...before, books: [...before.books, last] };
    const beforeBadges = computeBadges(before);
    const afterBadges = computeBadges(after);
    const comics = afterBadges.find((badge) => badge.id === 'comics')!;

    // 주인은 비공개 완독 책으로도 받는다 (HJ, 2026-12-27)
    expect(
      computeBadges(withPrivate).find((badge) => badge.id === 'comics')
    ).toMatchObject({ earned: true, level: 1 });
    expect(
      beforeBadges.find((badge) => badge.id === 'comics')?.progress
    ).toEqual({ current: 2, target: 3 });
    expect(afterBadges.find((badge) => badge.id === 'arts')?.progress).toEqual({
      current: 1,
      target: 3,
    });
    expect(newlyEarnedBadges(beforeBadges, afterBadges)).toContainEqual(comics);
    expect(getBadgeEvidence(comics, after)).toMatchObject({
      milestone: { count: 3, label: '3권' },
      books: [first, second, last].map(({ id, title }) => ({ id, title })),
    });

    const visitor = { ...after, isOwner: false, username: 'reader' };
    for (const html of [
      renderToStaticMarkup(<BadgeCollection {...visitor} />),
      renderToStaticMarkup(<BadgeSummary {...visitor} />),
    ]) {
      expect(html).toContain('컷과 컷 사이');
      expect(html).toContain('> 3권</span>');
      expect(html).toContain('comics-art-v1');
    }
    const roomBadge = recentRoomBadges(after).find(
      (badge) => badge.id === 'comics'
    )!;
    expect(roomBadge.book).toEqual({ id: last.id, title: last.title });
    expect(roomBadgeReason(roomBadge)).toBe(
      '만화·웹툰 분야의 서로 다른 책 3권 완독'
    );
    expect(
      recentRoomBadges(withPrivate).some((badge) => badge.id === 'comics')
    ).toBe(true);
  });

  it('비로그인 방문자에게는 미획득 책과 빈 비밀 칸을 보여주지 않는다', () => {
    const visitor = renderToStaticMarkup(
      <BadgeCollection {...input} isOwner={false} />
    );
    expect(visitor).not.toContain('data-badge-book');
    expect(visitor).not.toContain('비밀의 책');
    const owner = renderToStaticMarkup(<BadgeCollection {...input} isOwner />);
    expect(owner.match(/data-badge-book="true"/g)).toHaveLength(33);
    expect(owner.match(/data-cover="unwritten"/g)).toHaveLength(8);
    const earnedVisitor = renderToStaticMarkup(
      <BadgeCollection
        {...input}
        firstTasteAnalysisAt='2026-10-24T00:00:00Z'
        isOwner={false}
      />
    );
    expect(earnedVisitor).toContain('취향 발견');
    expect(earnedVisitor).not.toContain('비밀의 책');
    expect(earnedVisitor.match(/data-badge-book="true"/g)).toHaveLength(1);
  });
});
it('독서 빙고 첫 한 줄은 기존 성장 배지 책장에만 한 번 표시한다', () => {
  const props = {
    ...input,
    username: 'reader',
    isOwner: false,
    activity: {
      firstBingoOn: '2027-01-27',
      firstTasteAnalysisAt: null,
      firstCompatibilityAt: null,
      visitCount: null,
      visitMilestones: [],
    },
  };
  const badge = computeBadges(props).find((b) => b.id === 'bingo');
  expect(badge).toMatchObject({
    name: '첫 빙고',
    kind: 'growth',
    book: null,
    earned: true,
    earnedAt: '2027-01-27',
  });
  const collection = renderToStaticMarkup(<BadgeCollection {...props} />);
  const summary = renderToStaticMarkup(<BadgeSummary {...props} />);
  // A compact link on phones, a shelf on desktop. Only one is visible at a time.
  const [compact, shelf] = summary.split('<section');
  for (const html of [collection, compact, shelf])
    expect(html.match(/data-cover="bingo"/g)).toHaveLength(1);
  expect(collection).toContain('첫 빙고');
  expect(shelf).toContain('첫 빙고');
});

it('자유 모드에서 건너뛴 크기의 기록은 비워 두고 최고 표지 한 종만 센다', () => {
  const activity = {
    firstBingoOn: '2027-01-01',
    firstTasteAnalysisAt: null,
    firstCompatibilityAt: null,
    visitCount: null,
    visitMilestones: [],
    bingoMilestones: [
      { size: 5, at: '2027-02-03' },
      { size: 3, at: '2028-03-15' },
    ],
  };
  const props = { ...input, activity, username: 'reader', isOwner: true };
  const bingo = computeBadges(props).find((b) => b.id === 'bingo')!;
  expect(bingo.level).toBe(4);
  expect(bingo.earnedAt).toBe('2027-02-03');
  expect(bingo.stages?.map((s) => s.earnedAt)).toEqual([
    '2027-01-01',
    '2028-03-15',
    null,
    '2027-02-03',
    null,
    null,
    null,
  ]);
  expect(badgePresentation(bingo).title).toBe('독서 빙고 · 5×5');
  expect(renderToStaticMarkup(<BadgeSummary {...props} />)).toContain(
    '1 / 33종'
  );
  for (const size of [3, 4, 5, 6, 7, 8]) {
    const b = computeBadges({
      ...props,
      activity: { ...activity, bingoMilestones: [{ size, at: '2027-01-30' }] },
    }).find((b) => b.id === 'bingo')!;
    expect(b.level).toBe(size - 1);
    expect(badgePresentation(b).title).toBe('독서 빙고 · ' + size + '×' + size);
    expect(b.description).toContain(`${size}×${size} 빙고판에서 ${size}빙고`);
  }
});
