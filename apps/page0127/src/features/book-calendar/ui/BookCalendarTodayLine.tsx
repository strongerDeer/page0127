import { CtaAnchor } from '@/shared/lib/analytics/CtaAnchor';
import { CtaLink } from '@/shared/lib/analytics/CtaLink';

import {
  BOOK_EVENT_KIND_LABEL,
  type TodayNotice,
} from '@/entities/book-calendar';

/** 한 줄 높이 — 고정해 두어 날마다 문구 길이가 달라도 아래 책 위치가 흔들리지 않는다 */
export const TODAY_LINE_HEIGHT_PX = 44;

const KIND_TAG = {
  ticket: { label: '예매', className: 'bg-[#fbe7cf] text-[#9a5300]' },
  event: {
    label: BOOK_EVENT_KIND_LABEL.event,
    className: 'bg-[#fbe7cf] text-[#9a5300]',
  },
  exhibition: {
    label: BOOK_EVENT_KIND_LABEL.exhibition,
    className: 'bg-[#e4ecfa] text-[#22325a]',
  },
  day: {
    label: BOOK_EVENT_KIND_LABEL.day,
    className: 'bg-[#e4ecfa] text-[#22325a]',
  },
} as const;

/**
 * 책 달력 한 줄 — 오늘의 문장 위, 오늘(KST) 무언가 있는 날에만 (2026-12-05 HJ A)
 *
 * 서버 컴포넌트다: 날짜는 서버가 한국 시간으로 정해 첫 HTML 에 싣는다(특별한 날 테마와 같은 이유 —
 * 브라우저에서 정하면 한 줄이 늦게 끼어들어 아래 책이 밀린다, CLS).
 * 여러 개면 우선순위 첫 번째 하나 + "외 N".
 */
export const BookCalendarTodayLine = ({
  notices,
  href,
}: {
  notices: TodayNotice[];
  /** 누르면 갈 곳 — 보통 책 달력 페이지(/book-calendar). 없으면 첫 항목의 공식 링크 */
  href?: string | null;
}) => {
  const [first] = notices;
  if (!first) return null;
  const tag = KIND_TAG[first.kind];
  const target =
    href ??
    (first.kind === 'ticket'
      ? (first.row.ticket_url ?? first.row.link_url)
      : first.row.link_url);
  const isExternal = !!target && target.startsWith('https://');
  const rest = notices.length - 1;

  const body = (
    <>
      <span
        className={`shrink-0 rounded px-1.5 text-[11px] font-bold leading-5 ${tag.className}`}
      >
        {tag.label}
      </span>
      <span className='min-w-0 truncate'>
        <b className='font-semibold'>{first.row.title}</b> {first.message}
      </span>
      {rest > 0 && (
        <span className='shrink-0 text-[#5b6b85] dark:text-white/60'>
          외 {rest}
        </span>
      )}
      {target && (
        <span
          className='shrink-0 text-[#5b6b85] dark:text-white/60'
          aria-hidden
        >
          {isExternal ? '↗' : '›'}
        </span>
      )}
    </>
  );

  const className =
    'mx-auto flex h-full max-w-[780px] items-center gap-2 px-4 text-sm text-[#14294e] dark:text-white';

  return (
    <aside
      aria-label='오늘의 책 달력'
      style={{ height: TODAY_LINE_HEIGHT_PX }}
      className='border-b border-[#dbe3ee] bg-white/80 dark:border-white/10 dark:bg-white/5'
    >
      {target && !isExternal ? (
        <CtaLink
          href={target}
          location='book_event_today_line'
          className={`${className} hover:underline`}
        >
          {body}
        </CtaLink>
      ) : target ? (
        <CtaAnchor
          href={target}
          location='book_event_today_line'
          className={`${className} hover:underline`}
          target='_blank'
          rel='noopener noreferrer'
        >
          {body}
        </CtaAnchor>
      ) : (
        <p className={className}>{body}</p>
      )}
    </aside>
  );
};
