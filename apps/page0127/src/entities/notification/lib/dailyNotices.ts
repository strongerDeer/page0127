import { objectParticle } from '@/shared/lib/hangul';

import type { NotificationTargetType, NotificationType } from '../model/types';

/**
 * 아침 9시 알림 크론(/api/cron/daily-notices)이 "누구에게 무엇을" 보낼지 정하는 순수 함수들.
 *
 * 왜 한 크론·한 파일인가 (HJ 12/5, ③ A):
 * 한 사람에게 하루 1개까지만 보낸다. 크론을 종류별로 나누면 실행 순서가 곧 우선순위가 돼서
 * 시간이 엇갈리면 규칙이 깨진다. 후보를 전부 모은 뒤 여기서 한 번에 고른다.
 * DB·시계에 닿지 않으므로 규칙을 테스트로 고정할 수 있다 — 크론 라우트는 읽고 넣기만 한다.
 *
 * "이미 보냈나"는 새 표 없이 notifications 표를 조회해서 판단한다(HJ 12/5, ② A).
 * 읽은 알림은 30일 뒤 지워지지만(notifications/cleanup), 여기 규칙은 모두 30일 안을 본다.
 * 예외: 미접속 알림은 "다시 들어오기 전까지 한 번"이라 기간 없이 본다 — 안 들어온 사람의
 * 알림은 안 읽혀서 지워지지 않는다.
 */

/** 하루 1개만 고를 때의 순서 — 앞이 이긴다. 진 알림은 대부분 다음 날 다시 후보가 된다 */
export const DAILY_NOTICE_PRIORITY = [
  // 한 달에 몇 번뿐이고 날짜가 지나면 의미가 줄어든다
  'service_notice',
  // 내 서재에 있는 책 — 가장 개인적인 소식
  'story_published',
  'on_this_day',
  'year_cheer',
  // 2주 넘게 읽는 중 — 하루 늦어도 괜찮다
  'reading_reminder',
  // 30일 미접속 — 다른 알림이 있으면 그걸로 충분하다
  'dormant_story',
] as const satisfies readonly NotificationType[];

export type DailyNoticeType = (typeof DAILY_NOTICE_PRIORITY)[number];

export type NoticeCandidate = {
  userId: string;
  type: DailyNoticeType;
  message: string;
  targetType: NotificationTargetType | null;
  targetId: string | null;
  /** reading_reminder 만: 고르면 reading_reminded_at 을 적을 내 책 */
  bookId?: string;
};

/** 이미 보낸 알림 — notifications 표의 필요한 칸만 */
export type SentNotice = {
  user_id: string;
  type: NotificationType;
  target_id: string | null;
  message: string | null;
  created_at: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;
/** N년 전 오늘은 같은 사람에게 이 기간에 한 번까지 — 많이 읽은 해가 있으면 매일 올 수 있다 */
const ON_THIS_DAY_GAP_DAYS = 7;
/** N년 전 오늘로 볼 해 — 1년 전부터 10년 전까지 */
export const ON_THIS_DAY_MAX_YEARS = 10;
/** 책 이야기·공지는 이 기간 안에 올라온 것만 보낸다 — 하루 1개 규칙에 밀려도 며칠 안에 간다 */
const FRESH_DAYS = 7;
/** 이만큼 안 들어오면 미접속으로 본다 */
export const DORMANT_DAYS = 30;
/** 푸시 한 줄에 들어가도록 한 줄 평을 자른다 */
const REVIEW_MAX = 60;

// ── 날짜 (모두 KST 날짜 키 'YYYY-MM-DD') ──────────────────────────────

/** KST 날짜 키에 날을 더한다. 키는 달력 날짜라 UTC 로 계산해도 어긋나지 않는다 */
export const addDaysToKey = (key: string, days: number): string =>
  new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);

/** KST 그날 0시의 ISO 시각 */
export const kstDayStartIso = (key: string): string =>
  new Date(`${key}T00:00:00+09:00`).toISOString();

/** ISO 시각 → KST 날짜 키 */
const toKstKey = (iso: string): string =>
  new Date(Date.parse(iso) + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

/**
 * 오늘이 N년 전 오늘인 날짜들 — 크론이 `.in('completed_date', …)` 으로 바로 쓴다.
 * 2월 29일에 다 읽은 책은 그해 2월 29일에만 맞는다(평년엔 오지 않는다).
 */
export const onThisDayDates = (todayKey: string): string[] => {
  const [y, md] = [Number(todayKey.slice(0, 4)), todayKey.slice(5)];
  const dates: string[] = [];
  for (let n = 1; n <= ON_THIS_DAY_MAX_YEARS; n++) {
    const key = `${y - n}-${md}`;
    // 2026-02-29 처럼 없는 날짜는 건너뛴다
    if (addDaysToKey(key, 0) === key) dates.push(key);
  }
  return dates;
};

// ── 문장 ─────────────────────────────────────────────────────────────

const truncate = (text: string, max: number): string => {
  const chars = [...text.trim()];
  return chars.length > max
    ? `${chars.slice(0, max).join('')}…`
    : chars.join('');
};

/** 『제목』을 — 받침을 모르면(영문·숫자로 끝남) 조사 없이 */
const titleWithObject = (title: string): string =>
  `『${title}』${objectParticle(title) ?? ''}`;

// ── 후보 만들기 ───────────────────────────────────────────────────────

export type OnThisDayBook = {
  id: string;
  user_id: string;
  title: string;
  completed_date: string | null;
  one_line_review: string | null;
};

/**
 * N년 전 오늘 다 읽은 책 — 사람마다 하나. 한 줄 평이 있는 책이 먼저, 같으면 가까운 해가 먼저.
 * 문장 예: "3년 전 오늘 『모순』을 다 읽었어요. 그때 남긴 한 줄: 남주 찾기"
 */
export const buildOnThisDayCandidates = (
  books: OnThisDayBook[],
  todayKey: string
): NoticeCandidate[] => {
  const md = todayKey.slice(5);
  const year = Number(todayKey.slice(0, 4));
  const best = new Map<string, { book: OnThisDayBook; years: number }>();

  for (const book of books) {
    if (!book.completed_date || book.completed_date.slice(5) !== md) continue;
    const years = year - Number(book.completed_date.slice(0, 4));
    if (years < 1 || years > ON_THIS_DAY_MAX_YEARS) continue;

    const current = best.get(book.user_id);
    const hasReview = Boolean(book.one_line_review?.trim());
    const currentHasReview = Boolean(current?.book.one_line_review?.trim());
    const better =
      !current ||
      (hasReview && !currentHasReview) ||
      (hasReview === currentHasReview && years < current.years);
    if (better) best.set(book.user_id, { book, years });
  }

  return [...best.values()].map(({ book, years }) => {
    const review = book.one_line_review?.trim();
    return {
      userId: book.user_id,
      type: 'on_this_day',
      message:
        `${years}년 전 오늘 ${titleWithObject(book.title)} 다 읽었어요.` +
        (review ? ` 그때 남긴 한 줄: ${truncate(review, REVIEW_MAX)}` : ''),
      targetType: 'book',
      targetId: book.id,
    };
  });
};

export type PublishedStory = {
  id: string;
  book_id: string | null;
  book_title: string;
  published_at: string | null;
};

export type ShelfHolder = {
  user_id: string;
  /** 책 이야기의 book_id(전체 도서)로 이미 바꿔 둔 값 */
  global_book_id: string;
  status: 'want_to_read' | 'reading' | 'completed';
};

const storyMessage = (title: string, status: ShelfHolder['status']): string => {
  if (status === 'completed')
    return `『${title}』 이야기가 올라왔어요. 다 읽은 그 책, 다시 떠올려 볼까요?`;
  if (status === 'reading')
    return `읽고 있는 『${title}』 이야기가 올라왔어요.`;
  return `읽으려고 담아 둔 『${title}』 이야기가 올라왔어요.`;
};

/**
 * 내 서재에 있는 책의 책 이야기 — 공개 다음 날부터(HJ 12/5: 그사이 글을 고칠 수 있게).
 *
 * - 오늘 0시(KST) 전에 처음 공개된 글만. 9시에 돌면 어제 올린 글이 가장 새것이다.
 * - 7일 안에 처음 공개된 글만. published_at 은 "처음 공개한 시각"이라 껐다 켜도 다시 보내지 않는다.
 * - 크론은 지금 공개 상태인 글만 넘긴다 — 보내기 직전에 다시 확인하는 셈이다.
 * - 같은 책으로 이미 이야기 알림(미접속 알림 포함)을 받았으면 보내지 않는다.
 * - 그 책이 서재에 없는 사람에게는 보내지 않는다(미접속 알림에서만 쓴다).
 */
export const buildStoryCandidates = (
  stories: PublishedStory[],
  holders: ShelfHolder[],
  sent: SentNotice[],
  todayKey: string
): NoticeCandidate[] => {
  const todayStart = Date.parse(kstDayStartIso(todayKey));
  const oldest = todayStart - FRESH_DAYS * DAY_MS;
  const fresh = stories
    .filter(
      (s): s is PublishedStory & { book_id: string; published_at: string } => {
        if (!s.book_id || !s.published_at) return false;
        const at = Date.parse(s.published_at);
        return at < todayStart && at >= oldest;
      }
    )
    // 오래된 글부터 — 하루 1개에 밀리면 다음 날 그다음 글이 간다
    .sort((a, b) => a.published_at.localeCompare(b.published_at));

  const already = new Set(
    sent
      .filter(
        (n) =>
          n.type === 'story_published' ||
          n.type === 'dormant_story' ||
          n.type === 'story_map_ready'
      )
      .map((n) => `${n.user_id}:${n.target_id}`)
  );

  const candidates: NoticeCandidate[] = [];
  for (const story of fresh) {
    for (const holder of holders) {
      if (holder.global_book_id !== story.book_id) continue;
      const key = `${holder.user_id}:${story.book_id}`;
      if (already.has(key)) continue;
      // 같은 책을 두 번 담은 사람(재독)에게도 한 번만
      already.add(key);
      candidates.push({
        userId: holder.user_id,
        type: 'story_published',
        message: storyMessage(story.book_title, holder.status),
        targetType: 'global_book',
        targetId: story.book_id,
      });
    }
  }
  return candidates;
};

/**
 * 30일 동안 안 들어온 사람에게 한 번 — 그사이 올라온 책 이야기 중 가장 새 글로.
 * 올라온 글이 없으면 보내지 않는다(빈 "들어오세요" 문구는 쓰지 않는다).
 * 마지막 방문 뒤로 미접속·책 이야기 알림을 이미 받았으면 다시 보내지 않는다 — 다시 들어오면 풀린다.
 */
export const buildDormantCandidates = (
  lastVisitByUser: ReadonlyMap<string, string>,
  stories: PublishedStory[],
  sent: SentNotice[],
  todayKey: string
): NoticeCandidate[] => {
  const cutoff = addDaysToKey(todayKey, -DORMANT_DAYS);
  const withBook = stories
    .filter(
      (s): s is PublishedStory & { book_id: string; published_at: string } =>
        Boolean(s.book_id && s.published_at)
    )
    .sort((a, b) => b.published_at.localeCompare(a.published_at));

  const candidates: NoticeCandidate[] = [];
  for (const [userId, lastVisit] of lastVisitByUser) {
    // 마지막 방문 다음 날부터 오늘 전날까지 30일을 꼬박 비웠을 때
    if (lastVisit >= cutoff) continue;
    const since = kstDayStartIso(addDaysToKey(lastVisit, 1));
    const notified = sent.some(
      (n) =>
        n.user_id === userId &&
        (n.type === 'dormant_story' ||
          n.type === 'story_published' ||
          n.type === 'story_map_ready') &&
        n.created_at >= since
    );
    if (notified) continue;
    // 마지막 방문 다음 날부터 올라온 글 — 방문한 날 올라온 글은 봤을 수도 있다
    const story = withBook.find((s) => toKstKey(s.published_at) > lastVisit);
    if (!story) continue;
    candidates.push({
      userId,
      type: 'dormant_story',
      message: `혹시 『${story.book_title}』 읽으셨어요? page0127.에 이야기가 올라왔어요.`,
      targetType: 'global_book',
      targetId: story.book_id,
    });
  }
  return candidates;
};

export type ChangelogNotice = { date: string; title: string };

/** 같은 날 기록은 공지 한 번으로 묶는다 — 하루 1개 규칙 때문에 여러 날로 나뉘지 않게 */
const noticeMessage = (titles: string[]): string =>
  titles.length === 1
    ? `새 소식: ${titles[0]}`
    : `새 소식: ${titles[0]} 외 ${titles.length - 1}가지`;

/**
 * 새 기능 공지 — 업데이트 기록(CHANGELOG)에서 7일 안의 날짜를 날짜별로 묶어, 아직 안 받은 가장 오래된 묶음 하나.
 * 받은 사람인지는 같은 문장의 공지를 받았는지로 판단한다.
 * 30일 미접속인 사람(activeUserIds 밖)에게는 보내지 않는다 — 그 사람에게는 미접속 알림 한 번만 간다.
 */
export const buildServiceNoticeCandidates = (
  changelog: ChangelogNotice[],
  activeUserIds: Iterable<string>,
  sent: SentNotice[],
  todayKey: string
): NoticeCandidate[] => {
  const oldest = addDaysToKey(todayKey, -FRESH_DAYS);
  const byDate = new Map<string, string[]>();
  for (const entry of changelog) {
    const key = entry.date.replaceAll('.', '-');
    if (key < oldest || key > todayKey) continue;
    byDate.set(key, [...(byDate.get(key) ?? []), entry.title]);
  }
  const messages = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, titles]) => noticeMessage(titles));
  if (messages.length === 0) return [];

  const received = new Set(
    sent
      .filter((n) => n.type === 'service_notice')
      .map((n) => `${n.user_id}:${n.message}`)
  );

  const candidates: NoticeCandidate[] = [];
  for (const userId of activeUserIds) {
    const message = messages.find((m) => !received.has(`${userId}:${m}`));
    if (!message) continue;
    candidates.push({
      userId,
      type: 'service_notice',
      message,
      targetType: null,
      targetId: null,
    });
  }
  return candidates;
};

/**
 * 연말 응원 선물 — 기간 안에, 아직 안 연 사람에게 한 번(서재 카드 대신, HJ 12/5).
 * 기간 판단은 부르는 쪽이 한다(isCheerSeason).
 */
export const buildYearCheerCandidates = (
  activeUserIds: Iterable<string>,
  openedUserIds: ReadonlySet<string>,
  sent: SentNotice[],
  year: number
): NoticeCandidate[] => {
  const received = new Set(
    sent.filter((n) => n.type === 'year_cheer').map((n) => n.user_id)
  );
  return [...activeUserIds]
    .filter((id) => !openedUserIds.has(id) && !received.has(id))
    .map((userId) => ({
      userId,
      type: 'year_cheer',
      message: `${year} 연말 선물, 응원 문장이 도착했어요. 열어 볼까요?`,
      targetType: null,
      targetId: null,
    }));
};

// ── 고르기 ───────────────────────────────────────────────────────────

/**
 * 후보에서 한 사람에 하나씩 고른다.
 * - 오늘(KST) 이미 이 크론의 알림을 받은 사람은 건너뛴다 — 크론 재시도·수동 실행 중복 방지
 * - N년 전 오늘은 7일 안에 받았으면 건너뛴다(주 1회)
 * - 나머지는 DAILY_NOTICE_PRIORITY 순서, 같은 종류면 넘어온 순서
 */
export const pickDailyNotices = (
  candidates: NoticeCandidate[],
  sent: SentNotice[],
  todayKey: string
): NoticeCandidate[] => {
  const dailyTypes = new Set<NotificationType>(DAILY_NOTICE_PRIORITY);
  const todayStart = kstDayStartIso(todayKey);
  const gapStart = kstDayStartIso(
    addDaysToKey(todayKey, -(ON_THIS_DAY_GAP_DAYS - 1))
  );

  const gotToday = new Set(
    sent
      .filter((n) => dailyTypes.has(n.type) && n.created_at >= todayStart)
      .map((n) => n.user_id)
  );
  const gotOnThisDay = new Set(
    sent
      .filter((n) => n.type === 'on_this_day' && n.created_at >= gapStart)
      .map((n) => n.user_id)
  );

  const rank = (type: DailyNoticeType) => DAILY_NOTICE_PRIORITY.indexOf(type);
  const ordered = candidates
    .map((candidate, index) => ({ candidate, index }))
    .sort(
      (a, b) =>
        rank(a.candidate.type) - rank(b.candidate.type) || a.index - b.index
    );

  const chosen = new Map<string, NoticeCandidate>();
  for (const { candidate } of ordered) {
    const { userId, type } = candidate;
    if (chosen.has(userId) || gotToday.has(userId)) continue;
    if (type === 'on_this_day' && gotOnThisDay.has(userId)) continue;
    chosen.set(userId, candidate);
  }
  return [...chosen.values()];
};
