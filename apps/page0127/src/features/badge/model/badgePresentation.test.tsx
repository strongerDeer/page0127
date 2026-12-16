import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { BadgeCollection } from '../ui/BadgeCollection';
import { BadgeMedal } from '../ui/BadgeMedal';
import { BadgeSummary } from '../ui/BadgeSummary';
import {
  badgeLevelColor,
  badgeLevelValue,
  badgePresentation,
  badgeProgressLabel,
  badgeProgressPercent,
} from './badgePresentation';
import { computeBadges, SHELF_LEVELS, WIDE_VIEW_LEVELS } from './badges';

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
    expect(collection).toContain('전체 31종 중 1종 획득');
    expect(summary).toContain('1 / 31종');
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
    expect(collection).toContain(`전체 31종 중 ${earned}종 획득`);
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

  it('받은 31종은 각자의 표지와 제목을 사용한다', () => {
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

  it('비로그인 방문자에게는 미획득 책과 빈 비밀 칸을 보여주지 않는다', () => {
    const visitor = renderToStaticMarkup(
      <BadgeCollection {...input} isOwner={false} />
    );
    expect(visitor).not.toContain('data-badge-book');
    expect(visitor).not.toContain('비밀의 책');
    const owner = renderToStaticMarkup(<BadgeCollection {...input} isOwner />);
    expect(owner.match(/data-badge-book="true"/g)).toHaveLength(31);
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
  for (const html of [
    renderToStaticMarkup(<BadgeCollection {...props} />),
    renderToStaticMarkup(<BadgeSummary {...props} />),
  ]) {
    expect(html).toContain('첫 빙고');
    expect(html.match(/data-cover="bingo"/g)).toHaveLength(1);
  }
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
    '1 / 31종'
  );
  for (const size of [3, 4, 5, 6, 7, 8]) {
    const b = computeBadges({
      ...props,
      activity: { ...activity, bingoMilestones: [{ size, at: '2027-01-30' }] },
    }).find((b) => b.id === 'bingo')!;
    expect(b.level).toBe(size - 1);
    expect(badgePresentation(b).title).toBe('독서 빙고 · ' + size + '×' + size);
    expect(b.description).toContain(size * size + '권');
  }
});
