import { fetchAll } from '@/shared/api/fetchAll';
import { createAdminClient } from '@/shared/config/supabase/admin';
import { toKstDateKey } from '@/shared/lib/date';

import { type ReminderCandidate, selectDueReminders } from '@/entities/book';
import {
  addDaysToKey,
  buildDormantCandidates,
  buildOnThisDayCandidates,
  buildServiceNoticeCandidates,
  buildStoryCandidates,
  buildYearCheerCandidates,
  DAILY_NOTICE_PRIORITY,
  DORMANT_DAYS,
  kstDayStartIso,
  type NoticeCandidate,
  type OnThisDayBook,
  onThisDayDates,
  pickDailyNotices,
  type PublishedStory,
  type SentNotice,
  type ShelfHolder,
} from '@/entities/notification';
import { CHEER_YEAR, isCheerSeason } from '@/entities/year-cheer';

import { CHANGELOG } from '@/widgets/landing/model/siteInfo';

import { cronAuthResult } from '../../_helpers/cron-auth';
import { sendPushForNotifications } from '../../_helpers/push';
import { errorResponse, successResponse } from '../../_helpers/response';
import { sendPendingMapPushes } from '../../_helpers/storyMapPush';

/**
 * GET /api/cron/daily-notices
 * 아침 9시(KST)에 한 사람당 알림을 하나까지 보낸다. (HJ 12/5 알림 정리)
 *
 * 종류(앞이 이긴다): 새 기능 공지 > 내 서재 책의 책 이야기 > N년 전 오늘 > 연말 응원
 *   > 읽는 중 2주 > 30일 미접속. 규칙은 entities/notification/lib/dailyNotices 의 순수 함수에 있다.
 * 예전 reading-reminders 크론(매일 9시)을 흡수했다 — 같은 날 두 개가 가지 않게.
 *
 * 흐름:
 *   1. service_role 로 필요한 것만 읽는다 (다른 사람 책·방문 기록이라 RLS 를 넘어야 한다)
 *   2. 종류별 후보를 만들고 pickDailyNotices 로 한 사람에 하나씩 고른다
 *   3. 알림을 넣은 뒤, 고른 읽는 중 알림의 책에만 reading_reminded_at 을 적는다
 *      (진 알림은 적지 않는다 → 다음 날 다시 후보가 된다)
 *   4. 푸시를 켠 기기로도 보낸다
 *
 * 읽기가 하나라도 실패하면 아무것도 보내지 않는다 — 기록을 모른 채 보내면 같은 알림이 두 번 갈 수 있다.
 * ⚠️ Vercel Cron은 GET으로 호출한다.
 */
export const dynamic = 'force-dynamic';

/** "이미 보냈나"를 볼 기간 — 규칙들이 보는 가장 긴 기간(7일)보다 넉넉하게, 읽은 알림이 지워지는 30일 안 */
const HISTORY_DAYS = 30;

export async function GET(request: Request) {
  try {
    const auth = cronAuthResult(request);
    if (!auth.ok) {
      return errorResponse(auth.message, auth.status);
    }

    const admin = createAdminClient();
    const todayKey = toKstDateKey(new Date());
    // 글 저장 직후 처리하지 못한 푸시를 보낸다. 일반 책 이야기 알림 중복도 피한다.
    await sendPendingMapPushes();
    const dailyTypes = [...DAILY_NOTICE_PRIORITY, 'story_map_ready'];

    const [
      recentSent,
      dormantSent,
      visits,
      onThisDayBooks,
      stories,
      readingBooks,
      cheers,
    ] = await Promise.all([
      fetchAll<SentNotice>(
        (from, to) =>
          admin
            .from('notifications')
            .select('user_id, type, target_id, message, created_at')
            .in('type', dailyTypes)
            .gte(
              'created_at',
              kstDayStartIso(addDaysToKey(todayKey, -HISTORY_DAYS))
            )
            .order('created_at')
            .order('id')
            .range(from, to),
        'daily-notices-sent'
      ),
      // 미접속 알림은 "다시 들어오기 전까지 한 번" — 기간 없이 본다(안 읽힌 알림은 지워지지 않는다)
      fetchAll<SentNotice>(
        (from, to) =>
          admin
            .from('notifications')
            .select('user_id, type, target_id, message, created_at')
            .eq('type', 'dormant_story')
            .order('created_at')
            .order('id')
            .range(from, to),
        'daily-notices-dormant-sent'
      ),
      fetchAll<{ user_id: string; visit_date: string }>(
        (from, to) =>
          admin
            .from('user_daily_visits')
            .select('user_id, visit_date')
            .order('user_id')
            .order('visit_date')
            .range(from, to),
        'daily-notices-visits'
      ),
      // N년 전 오늘 — 날짜 목록으로 바로 거른다(월·일 비교는 PostgREST 로 못 한다)
      fetchAll<OnThisDayBook>(
        (from, to) =>
          admin
            .from('books')
            .select('id, user_id, title, completed_date, one_line_review')
            .eq('status', 'completed')
            .in('completed_date', onThisDayDates(todayKey))
            .order('id')
            .range(from, to),
        'daily-notices-on-this-day'
      ),
      // 지금 공개 상태인 책 이야기만 — 보내기 직전에 다시 확인하는 셈이다(HJ 12/5)
      fetchAll<PublishedStory>(
        (from, to) =>
          admin
            .from('stories')
            .select('id, book_id, book_title, published_at')
            .eq('is_published', true)
            .not('book_id', 'is', null)
            .order('published_at')
            .order('id')
            .range(from, to),
        'daily-notices-stories'
      ),
      fetchAll<ReminderCandidate>(
        (from, to) =>
          admin
            .from('books')
            .select(
              'id, user_id, title, start_date, created_at, reading_reminded_at'
            )
            .eq('status', 'reading')
            .order('id')
            .range(from, to),
        'daily-notices-reading'
      ),
      isCheerSeason(todayKey)
        ? fetchAll<{ user_id: string }>(
            (from, to) =>
              admin
                .from('year_cheers')
                .select('user_id')
                .eq('year', CHEER_YEAR)
                .order('user_id')
                .range(from, to),
            'daily-notices-cheers'
          )
        : Promise.resolve([]),
    ]);

    if (
      !recentSent ||
      !dormantSent ||
      !visits ||
      !onThisDayBooks ||
      !stories ||
      !readingBooks ||
      !cheers
    ) {
      return errorResponse('알림 후보 조회에 실패했습니다.', 500);
    }

    const sent = [
      ...recentSent.filter((n) => n.type !== 'dormant_story'),
      ...dormantSent,
    ];

    // 사람마다 마지막 방문일. 정렬해 읽었으므로 마지막 값이 가장 최근이다
    const lastVisitByUser = new Map<string, string>();
    for (const { user_id, visit_date } of visits) {
      lastVisitByUser.set(user_id, visit_date);
    }
    const activeSince = addDaysToKey(todayKey, -DORMANT_DAYS);
    const activeUserIds = [...lastVisitByUser]
      .filter(([, lastVisit]) => lastVisit >= activeSince)
      .map(([userId]) => userId);

    // 책 이야기 책을 서재에 담은 사람 — 서재 책은 전체 도서와 isbn 으로 잇는다
    const holders = await loadShelfHolders(admin, stories, todayKey);
    if (!holders) {
      return errorResponse('책 이야기 독자 조회에 실패했습니다.', 500);
    }

    const candidates: NoticeCandidate[] = [
      ...buildServiceNoticeCandidates(CHANGELOG, activeUserIds, sent, todayKey),
      ...buildStoryCandidates(stories, holders, sent, todayKey),
      ...buildOnThisDayCandidates(onThisDayBooks, todayKey),
      ...(isCheerSeason(todayKey)
        ? buildYearCheerCandidates(
            activeUserIds,
            new Set(cheers.map((c) => c.user_id)),
            sent,
            CHEER_YEAR
          )
        : []),
      ...selectDueReminders(readingBooks, todayKey).map(
        ({ book, dayCount }): NoticeCandidate => ({
          userId: book.user_id,
          type: 'reading_reminder',
          message: `『${book.title}』 읽은 지 ${dayCount}일째예요. 다 읽었다면 완독으로 바꿔 주세요.`,
          targetType: 'book',
          targetId: book.id,
          bookId: book.id,
        })
      ),
      ...buildDormantCandidates(lastVisitByUser, stories, sent, todayKey),
    ];

    const picked = pickDailyNotices(candidates, sent, todayKey);
    if (picked.length === 0) {
      return successResponse({ message: '보낼 알림 없음', sentCount: 0 });
    }

    const notifications = picked.map((c) => ({
      user_id: c.userId,
      // 나에게 오는 알림 — 보낸 사람도 본인
      actor_id: c.userId,
      type: c.type,
      target_type: c.targetType,
      target_id: c.targetId,
      message: c.message,
    }));

    const { error: insertError } = await admin
      .from('notifications')
      .insert(notifications);

    if (insertError) {
      console.error('아침 알림 삽입 실패:', insertError);
      return errorResponse('알림 생성에 실패했습니다.', 500);
    }

    // 알림을 넣은 뒤에만 적는다 — 반대 순서면 삽입 실패 시 '알렸음'만 남는다
    const remindedBookIds = picked.flatMap((c) =>
      c.type === 'reading_reminder' && c.bookId ? [c.bookId] : []
    );
    if (remindedBookIds.length > 0) {
      const { error: markError } = await admin
        .from('books')
        .update({ reading_reminded_at: new Date().toISOString() })
        .in('id', remindedBookIds);
      if (markError) {
        // 알림은 이미 갔다 — 실패로 돌리지 않는다(내일 한 번 더 갈 수 있음)
        console.error('reading_reminded_at 기록 실패:', markError);
      }
    }

    const push = await sendPushForNotifications(notifications);

    const byType = Object.fromEntries(
      DAILY_NOTICE_PRIORITY.map((type) => [
        type,
        picked.filter((c) => c.type === type).length,
      ])
    );

    return successResponse({
      message: `아침 알림 ${picked.length}건 발송`,
      sentCount: picked.length,
      byType,
      pushSent: push.sent,
    });
  } catch (e) {
    console.error('GET /api/cron/daily-notices error:', e);
    return errorResponse('아침 알림 발송 중 오류가 발생했습니다.', 500);
  }
}

/**
 * 최근 7일 안에 처음 공개된 책 이야기의 책을 서재에 담은 사람.
 * 오래된 글까지 읽을 필요는 없다 — buildStoryCandidates 가 7일 밖은 버린다.
 */
const loadShelfHolders = async (
  admin: ReturnType<typeof createAdminClient>,
  stories: PublishedStory[],
  todayKey: string
): Promise<ShelfHolder[] | null> => {
  const since = kstDayStartIso(addDaysToKey(todayKey, -8));
  const bookIds = [
    ...new Set(
      stories.flatMap((s) =>
        s.book_id && s.published_at && s.published_at >= since
          ? [s.book_id]
          : []
      )
    ),
  ];
  if (bookIds.length === 0) return [];

  const { data: globalBooks, error: globalError } = await admin
    .from('global_books')
    .select('id, isbn')
    .in('id', bookIds);
  if (globalError) {
    console.error('책 이야기 전체 도서 조회 실패:', globalError);
    return null;
  }
  const bookIdByIsbn = new Map(
    (globalBooks ?? []).flatMap((b: { id: string; isbn: string | null }) =>
      b.isbn ? [[b.isbn, b.id] as const] : []
    )
  );
  if (bookIdByIsbn.size === 0) return [];

  const rows = await fetchAll<{
    user_id: string;
    isbn: string;
    status: ShelfHolder['status'];
  }>(
    (from, to) =>
      admin
        .from('books')
        .select('user_id, isbn, status')
        .in('isbn', [...bookIdByIsbn.keys()])
        .order('id')
        .range(from, to),
    'daily-notices-holders'
  );
  if (!rows) return null;

  return rows.flatMap((row) => {
    const globalBookId = bookIdByIsbn.get(row.isbn);
    return globalBookId
      ? [
          {
            user_id: row.user_id,
            global_book_id: globalBookId,
            status: row.status,
          },
        ]
      : [];
  });
};
