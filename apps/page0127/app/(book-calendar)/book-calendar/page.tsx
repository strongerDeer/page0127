import { TrackView } from '@/shared/lib/analytics/TrackView';
import { toKstDateKey } from '@/shared/lib/date';
import { buildShareMetadata } from '@/shared/lib/seo/shareMetadata';

import {
  getHolidays,
  getPublishedBookEvents,
} from '@/entities/book-calendar/server';
import { getPublishedStories } from '@/entities/story/server';

import {
  BOOK_CALENDAR_FILTERS,
  type BookCalendarFilter,
  BookCalendarMonth,
} from '@/features/book-calendar';

import { SITE_INFO } from '@/widgets/landing/model/siteInfo';
import { StandaloneShell } from '@/widgets/StandaloneShell';

import type { Metadata } from 'next';

/**
 * /book-calendar — 책 달력, 기본은 월 달력·?v=list 는 다가오는 일정 (2026-12-05 HJ A안: 오늘의 문장·필사 같은 단독 페이지)
 *
 * 비회원도 연다. 다른 달(?m=)·칩(?k=)은 같은 페이지라 canonical 은 하나.
 * 데이터는 어드민(/admin/book-calendar)이 넣은 공개 목록 — 날짜 판단은 entities/book-calendar 순수 함수.
 */
const DESCRIPTION =
  '서울국제도서전 같은 도서전, 책 전시, 세계 책의 날·독서의 달 같은 책 기념일을 한 달씩 모았어요. 얼리버드·예매 시작일도 함께 알려 드려요.';
const TITLE = '책 달력 · 도서전·책 전시·책 기념일 일정 | page0127.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/book-calendar' },
  ...buildShareMetadata({
    path: '/book-calendar',
    title: TITLE,
    description: DESCRIPTION,
  }),
};

const WAYS_OF_READING_STORY_ID = 'd1cc50fe-1d5c-4f8f-abce-ee82357bc67b';

type PageProps = {
  searchParams: Promise<{
    m?: string | string[];
    k?: string | string[];
    v?: string | string[];
  }>;
};

const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

/** ?m=2027-06 — 이상한 값이면 이번 달 */
const parseMonth = (value: string | undefined, today: string) =>
  value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : today.slice(0, 7);

const parseFilter = (value: string | undefined): BookCalendarFilter =>
  (BOOK_CALENDAR_FILTERS as readonly string[]).includes(value ?? '')
    ? (value as BookCalendarFilter)
    : 'all';

const BookCalendarPage = async ({ searchParams }: PageProps) => {
  const today = toKstDateKey(new Date());
  const [params, events] = await Promise.all([
    searchParams,
    getPublishedBookEvents(),
  ]);
  const month = parseMonth(first(params.m), today);
  // 공휴일은 API(하루 캐시) → 실패하면 코드 날짜표. 어떤 경우에도 던지지 않는다.
  const holidays = await getHolidays(month.slice(0, 4));
  const exhibition = events.find(
    (event) =>
      event.kind === 'exhibition' &&
      event.link_url?.includes('exhId=202601160002037')
  );
  // 공개 목록으로 확인하므로 후기 초안을 노출하지 않는다.
  const story = exhibition
    ? await getPublishedStories()
        .then((stories) =>
          stories.find((item) => item.id === WAYS_OF_READING_STORY_ID)
        )
        .catch(() => undefined)
    : undefined;
  const reviews =
    exhibition && story
      ? {
          [exhibition.id]: {
            href: `/blog/${story.slug}`,
            title: '〈읽기의 기술〉 관람 후기',
            image: story.coverImage?.src ?? exhibition.poster_url,
          },
        }
      : {};

  return (
    <StandaloneShell
      title='책 달력'
      titleHref='/book-calendar'
      loginHref='/login?next=/book-calendar'
    >
      <main>
        {/* 열림만 센다 — 달 이동·칩·보기 전환은 같은 화면이라 다시 세지 않는다 */}
        <TrackView
          event='book_calendar_view'
          params={{
            view: first(params.v) === 'list' ? 'list' : 'calendar',
            kind: parseFilter(first(params.k)),
          }}
        />
        <BookCalendarMonth
          reportUrl={SITE_INFO.contact.kakaoOpenChatUrl}
          events={events}
          reviews={reviews}
          today={today}
          month={month}
          holidays={holidays}
          filter={parseFilter(first(params.k))}
          view={first(params.v) === 'list' ? 'list' : 'calendar'}
        />
      </main>
    </StandaloneShell>
  );
};

export default BookCalendarPage;
