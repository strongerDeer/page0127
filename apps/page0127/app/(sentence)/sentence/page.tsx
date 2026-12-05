import { toKstDateKey } from '@/shared/lib/date';
import { buildShareMetadata } from '@/shared/lib/seo/shareMetadata';

import { todayNotices } from '@/entities/book-calendar';
import { getPublishedBookEvents } from '@/entities/book-calendar/server';
import {
  resolveSentenceTheme,
  type SentenceTheme,
} from '@/entities/daily-sentence';

import {
  BookCalendarTodayLine,
  TODAY_LINE_HEIGHT_PX,
} from '@/features/book-calendar';
import { SentenceBook } from '@/features/daily-sentence';
import { getTodaySentenceState } from '@/features/daily-sentence/api/getTodaySentenceState';

import { StandaloneShell } from '@/widgets/StandaloneShell';

import type { Metadata } from 'next';
import type { CSSProperties } from 'react';

/**
 * /sentence — 오늘의 문장 랜딩 (HJ, 2026-11-24 시안 v5)
 *
 * "이 서비스만 써도 되는 형태" — 그래서 사이트 GNB·탭바 대신 전용 머리글(앱 아이콘 + page0127. | 오늘의 문장)만 둔다 — 머리글·☰ 목차·푸터는 StandaloneShell(11/26).
 * 라우트 그룹 (sentence) 로 (public) 셸 밖에 둔 이유가 그것이다.
 * 홈 당근(<a>)은 이 페이지로 오고, 서재 배너(Link)는 @modal/(.)sentence 가 가로채 같은 SentenceBook 을 모달로 띄운다.
 *
 * 비회원도 뽑는다. 페이지는 색인하되 문장 본문은 HTML 에 넣지 않는다(펼친 뒤 브라우저가 받아 온다) —
 * 권리자 요청이 오면 문장을 끄기 쉽게, 검색 결과에 문장이 쌓이지 않게.
 */
const SENTENCE_DESCRIPTION =
  '하루에 한 번, 책 사이 당근을 뽑으면 베스트셀러·스테디셀러 속 책 명언 한 줄과 오늘의 독서운이 나와요. 로그인하지 않아도 뽑을 수 있고, 마음에 드는 문장은 카드로 공유할 수 있어요.';

export const metadata: Metadata = {
  title: '오늘의 문장 뽑기 · 책 속의 한 줄 | page0127.',
  description: SENTENCE_DESCRIPTION,
  alternates: { canonical: '/sentence' },
  // "복사" 글에 /sentence 링크가 붙는다 — 미리보기 제목에는 서비스 이름까지 단다
  ...buildShareMetadata({
    path: '/sentence',
    title: '오늘의 문장 뽑기 · 책 속의 한 줄 | page0127.',
    description: SENTENCE_DESCRIPTION,
  }),
};

type SentencePageProps = {
  /** theme — 특별한 날 테마 미리 보기(로컬·스테이징만, resolveSentenceTheme) */
  searchParams: Promise<{ theme?: string | string[] }>;
};

/** 테마 날 책상 아래 바탕 — 무대(.desk) 맨 아래 색과 잇는다(Tailwind 는 클래스 이름을 통째로 적어야 한다) */
const THEME_BODY: Record<SentenceTheme, string> = {
  christmas: 'bg-[#0b4fae]',
  newyear: 'bg-[#f6efe3]',
};

const SentencePage = async ({ searchParams }: SentencePageProps) => {
  const [state, { theme: preview }, bookEvents] = await Promise.all([
    getTodaySentenceState(),
    searchParams,
    getPublishedBookEvents(),
  ]);
  const today = toKstDateKey(new Date());
  // 특별한 날(크리스마스 …)이면 그날만 다른 옷 — 서버가 한국 시간으로 정해 첫 HTML 에 싣는다
  const theme = resolveSentenceTheme(today, preview);
  // 책 달력: 오늘 무언가 있는 날에만 한 줄(테마와 겹쳐도 테마는 그대로, 한 줄은 그 위에)
  const notices = todayNotices(bookEvents, today);

  return (
    <StandaloneShell
      title='오늘의 문장'
      loginHref='/login?next=/sentence'
      bodyClassName={
        theme ? THEME_BODY[theme] : 'bg-[#d6e3f6] dark:bg-[#0d1526]'
      }
    >
      <main>
        <h1 className='sr-only'>오늘의 문장 뽑기</h1>
        <BookCalendarTodayLine notices={notices} />
        {/* 한 줄이 있는 날은 책상 높이를 그만큼 줄여 첫 화면이 한 화면에 그대로 들어가게(.desk 의 --desk-h) */}
        <div
          style={
            notices.length > 0
              ? ({
                  '--desk-h': `max(620px, calc(100svh - 59px - ${TODAY_LINE_HEIGHT_PX}px))`,
                } as CSSProperties)
              : undefined
          }
        >
          <SentenceBook {...state} variant='page' theme={theme} />
        </div>
      </main>
    </StandaloneShell>
  );
};

export default SentencePage;
