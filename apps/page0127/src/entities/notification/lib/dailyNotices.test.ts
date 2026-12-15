import { describe, expect, it } from 'vitest';

import {
  buildDormantCandidates,
  buildOnThisDayCandidates,
  buildServiceNoticeCandidates,
  buildStoryCandidates,
  buildYearCheerCandidates,
  type NoticeCandidate,
  onThisDayDates,
  pickDailyNotices,
  type SentNotice,
} from './dailyNotices';

const TODAY = '2026-12-06';

const sentOf = (overrides: Partial<SentNotice>): SentNotice => ({
  user_id: 'u1',
  type: 'on_this_day',
  target_id: null,
  message: null,
  created_at: '2026-12-01T00:00:00Z',
  ...overrides,
});

const candidate = (overrides: Partial<NoticeCandidate>): NoticeCandidate => ({
  userId: 'u1',
  type: 'on_this_day',
  message: '문장',
  targetType: null,
  targetId: null,
  ...overrides,
});

describe('onThisDayDates', () => {
  it('1~10년 전 같은 월·일을 돌려준다', () => {
    const dates = onThisDayDates(TODAY);
    expect(dates).toHaveLength(10);
    expect(dates[0]).toBe('2025-12-06');
    expect(dates[9]).toBe('2016-12-06');
  });

  it('2월 29일은 윤년만 남긴다', () => {
    expect(onThisDayDates('2028-02-29')).toEqual(['2024-02-29', '2020-02-29']);
  });
});

describe('buildOnThisDayCandidates', () => {
  const book = (
    overrides: Partial<Parameters<typeof buildOnThisDayCandidates>[0][number]>
  ) => ({
    id: 'b1',
    user_id: 'u1',
    title: '모순',
    completed_date: '2023-12-06',
    one_line_review: null,
    ...overrides,
  });

  it('N년 전 오늘 문장에 한 줄 평을 붙인다', () => {
    const [notice] = buildOnThisDayCandidates(
      [book({ one_line_review: '남주 찾기' })],
      TODAY
    );
    expect(notice?.message).toBe(
      '3년 전 오늘 『모순』을 다 읽었어요. 그때 남긴 한 줄: 남주 찾기'
    );
    expect(notice).toMatchObject({ targetType: 'book', targetId: 'b1' });
  });

  it('받침 없는 제목은 를, 판단할 수 없으면 조사 없이', () => {
    const [a] = buildOnThisDayCandidates(
      [book({ title: '데미안의 바다' })],
      TODAY
    );
    const [b] = buildOnThisDayCandidates([book({ title: '1984' })], TODAY);
    expect(a?.message).toBe('3년 전 오늘 『데미안의 바다』를 다 읽었어요.');
    expect(b?.message).toBe('3년 전 오늘 『1984』 다 읽었어요.');
  });

  it('한 사람에 하나 — 한 줄 평 있는 책, 그다음 가까운 해', () => {
    const picks = buildOnThisDayCandidates(
      [
        book({
          id: 'old-review',
          completed_date: '2019-12-06',
          one_line_review: '좋았다',
        }),
        book({ id: 'recent', completed_date: '2025-12-06' }),
        book({ id: 'other-user', user_id: 'u2', completed_date: '2024-12-06' }),
      ],
      TODAY
    );
    expect(picks.map((p) => p.targetId).sort()).toEqual([
      'old-review',
      'other-user',
    ]);
  });

  it('올해·11년 전·다른 날은 뺀다', () => {
    expect(
      buildOnThisDayCandidates(
        [
          book({ completed_date: '2026-12-06' }),
          book({ completed_date: '2015-12-06' }),
          book({ completed_date: '2023-12-07' }),
        ],
        TODAY
      )
    ).toEqual([]);
  });
});

describe('buildStoryCandidates', () => {
  const story = {
    id: 's1',
    book_id: 'g1',
    book_title: '모순',
    // 12/5 21시 KST 공개 → 12/6 9시에 간다
    published_at: '2026-12-05T12:00:00Z',
  };

  it('공개 다음 날, 그 책이 서재에 있는 사람에게만 보낸다', () => {
    const notices = buildStoryCandidates(
      [story],
      [
        { user_id: 'done', global_book_id: 'g1', status: 'completed' },
        { user_id: 'want', global_book_id: 'g1', status: 'want_to_read' },
        { user_id: 'other', global_book_id: 'g2', status: 'completed' },
      ],
      [],
      TODAY
    );
    expect(notices.map((n) => [n.userId, n.message])).toEqual([
      [
        'done',
        '『모순』 이야기가 올라왔어요. 다 읽은 그 책, 다시 떠올려 볼까요?',
      ],
      ['want', '읽으려고 담아 둔 『모순』 이야기가 올라왔어요.'],
    ]);
  });

  it('오늘 0시 뒤에 공개한 글은 내일로 미룬다(그사이 고칠 수 있게)', () => {
    const today = { ...story, published_at: '2026-12-05T15:30:00Z' }; // 12/6 00:30 KST
    expect(
      buildStoryCandidates(
        [today],
        [{ user_id: 'u1', global_book_id: 'g1', status: 'completed' }],
        [],
        TODAY
      )
    ).toEqual([]);
  });

  it('7일보다 오래된 글, 이미 같은 책 알림을 받은 사람은 뺀다', () => {
    const old = { ...story, published_at: '2026-11-20T00:00:00Z' };
    const holders = [
      { user_id: 'u1', global_book_id: 'g1', status: 'completed' as const },
    ];
    expect(buildStoryCandidates([old], holders, [], TODAY)).toEqual([]);
    expect(
      buildStoryCandidates(
        [story],
        holders,
        [sentOf({ type: 'story_published', target_id: 'g1' })],
        TODAY
      )
    ).toEqual([]);
  });

  it('관계도 완성 알림을 받은 회원에게 같은 책 이야기 알림을 다시 보내지 않는다', () => {
    expect(
      buildStoryCandidates(
        [story],
        [{ user_id: 'u1', global_book_id: 'g1', status: 'reading' }],
        [sentOf({ type: 'story_map_ready', target_id: 'g1' })],
        TODAY
      )
    ).toEqual([]);
  });

  it('같은 책을 두 번 담은 사람(재독)에게도 한 번만', () => {
    const holders = [
      { user_id: 'u1', global_book_id: 'g1', status: 'completed' as const },
      { user_id: 'u1', global_book_id: 'g1', status: 'reading' as const },
    ];
    expect(buildStoryCandidates([story], holders, [], TODAY)).toHaveLength(1);
  });
});

describe('buildDormantCandidates', () => {
  const stories = [
    {
      id: 'old',
      book_id: 'g-old',
      book_title: '옛 책',
      published_at: '2026-10-01T00:00:00Z',
    },
    {
      id: 'new',
      book_id: 'g-new',
      book_title: '모순',
      published_at: '2026-11-20T00:00:00Z',
    },
  ];

  it('30일을 꼬박 비운 사람에게 그사이 올라온 가장 새 글로 한 번', () => {
    const notices = buildDormantCandidates(
      new Map([
        ['away', '2026-11-05'], // 11/6~12/5 = 30일 비움
        ['recent', '2026-11-06'], // 29일 — 아직
      ]),
      stories,
      [],
      TODAY
    );
    expect(notices).toEqual([
      expect.objectContaining({
        userId: 'away',
        targetId: 'g-new',
        message: '혹시 『모순』 읽으셨어요? page0127.에 이야기가 올라왔어요.',
      }),
    ]);
  });

  it('그사이 올라온 글이 없으면 보내지 않는다', () => {
    expect(
      buildDormantCandidates(
        new Map([['away', '2026-11-01']]),
        [stories[0]!],
        [],
        TODAY
      )
    ).toEqual([]);
  });

  it('마지막 방문 뒤 이미 받았으면 다시 들어오기 전까지 보내지 않는다', () => {
    const lastVisit = new Map([['away', '2026-10-15']]);
    const sent = [
      sentOf({
        user_id: 'away',
        type: 'dormant_story',
        created_at: '2026-11-15T00:00:00Z',
      }),
    ];
    expect(buildDormantCandidates(lastVisit, stories, sent, TODAY)).toEqual([]);
    // 마지막 방문(11/1)이 받은 날(11/15)보다 앞이면 아직 안 돌아온 것
    const visitedAgain = new Map([['away', '2026-11-01']]);
    expect(buildDormantCandidates(visitedAgain, stories, sent, TODAY)).toEqual(
      []
    );
    // 받은 뒤(10/20)에 다시 들어왔다(11/1) 또 30일을 비웠으면 다시 한 번
    const sentBefore = [
      sentOf({
        user_id: 'away',
        type: 'dormant_story',
        created_at: '2026-10-20T00:00:00Z',
      }),
    ];
    expect(
      buildDormantCandidates(visitedAgain, stories, sentBefore, TODAY)
    ).toHaveLength(1);
  });
});

describe('buildServiceNoticeCandidates', () => {
  const changelog = [
    { date: '2026.12.05', title: '책 달력이 생겼어요' },
    { date: '2026.12.05', title: '모아 둔 문장을 한꺼번에 붙여 넣어요' },
    { date: '2026.12.03', title: '성향 테스트가 생겼어요' },
    { date: '2026.11.25', title: '오래된 소식' },
  ];

  it('7일 안의 기록을 날짜별로 묶어, 안 받은 가장 오래된 묶음 하나를 보낸다', () => {
    const [first] = buildServiceNoticeCandidates(changelog, ['u1'], [], TODAY);
    expect(first?.message).toBe('새 소식: 성향 테스트가 생겼어요');

    const sent = [sentOf({ type: 'service_notice', message: first!.message })];
    const [second] = buildServiceNoticeCandidates(
      changelog,
      ['u1'],
      sent,
      TODAY
    );
    expect(second?.message).toBe('새 소식: 책 달력이 생겼어요 외 1가지');
  });

  it('활동 중인 사람에게만', () => {
    expect(buildServiceNoticeCandidates(changelog, [], [], TODAY)).toEqual([]);
  });
});

describe('buildYearCheerCandidates', () => {
  it('안 열었고 아직 안 받은 사람에게만', () => {
    const notices = buildYearCheerCandidates(
      ['opened', 'sent', 'fresh'],
      new Set(['opened']),
      [sentOf({ user_id: 'sent', type: 'year_cheer' })],
      2026
    );
    expect(notices.map((n) => n.userId)).toEqual(['fresh']);
  });
});

describe('pickDailyNotices', () => {
  it('한 사람에 하나, 우선순위 순서로 고른다', () => {
    const picked = pickDailyNotices(
      [
        candidate({ type: 'dormant_story' }),
        candidate({ type: 'on_this_day' }),
        candidate({ type: 'story_published' }),
        candidate({ userId: 'u2', type: 'reading_reminder' }),
      ],
      [],
      TODAY
    );
    expect(picked.map((p) => [p.userId, p.type])).toEqual([
      ['u1', 'story_published'],
      ['u2', 'reading_reminder'],
    ]);
  });

  it('오늘 이미 받은 사람은 건너뛴다(크론 재시도)', () => {
    const sent = [
      sentOf({ type: 'reading_reminder', created_at: '2026-12-06T00:00:00Z' }),
    ];
    expect(
      pickDailyNotices([candidate({ type: 'story_published' })], sent, TODAY)
    ).toEqual([]);
  });

  it('어제 받은 건 상관없다', () => {
    const sent = [
      sentOf({ type: 'reading_reminder', created_at: '2026-12-05T00:00:00Z' }),
    ];
    expect(
      pickDailyNotices([candidate({ type: 'story_published' })], sent, TODAY)
    ).toHaveLength(1);
  });

  it('N년 전 오늘은 7일에 한 번 — 막히면 다음 순위가 간다', () => {
    const sent = [
      sentOf({ type: 'on_this_day', created_at: '2026-11-30T00:00:00Z' }),
    ]; // 6일 전
    const picked = pickDailyNotices(
      [
        candidate({ type: 'on_this_day' }),
        candidate({ type: 'reading_reminder' }),
      ],
      sent,
      TODAY
    );
    expect(picked.map((p) => p.type)).toEqual(['reading_reminder']);

    const weekAgo = [
      sentOf({ type: 'on_this_day', created_at: '2026-11-29T00:00:00Z' }),
    ]; // 7일 전
    expect(
      pickDailyNotices([candidate({ type: 'on_this_day' })], weekAgo, TODAY)
    ).toHaveLength(1);
  });
});
