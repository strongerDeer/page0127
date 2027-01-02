import { toKstDateKey } from '@/shared/lib/date';

import {
  BOOK_CALENDAR_FILTERS,
  type BookCalendarFilter,
} from '@/features/book-calendar';

import { renderBookCalendar } from './BookCalendarScreen';

export { metadata } from './BookCalendarScreen';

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
  const { m, k, v } = await searchParams;
  return renderBookCalendar({
    today,
    month: parseMonth(first(m), today),
    filter: parseFilter(first(k)),
    view: first(v) === 'list' ? 'list' : 'calendar',
  });
};

export default BookCalendarPage;
