/** 책 달력 항목 종류 — 행사(도서전) / 전시 / 기념일 */
export type BookEventKind = 'event' | 'exhibition' | 'day';

/** book_events 한 줄 (supabase/migrations/20261205020000_book_events.sql) — 날짜는 'YYYY-MM-DD'(한국 날짜) */
export type BookEventRow = {
  id: string;
  kind: BookEventKind;
  title: string;
  summary: string;
  place: string | null;
  link_url: string | null;
  starts_on: string;
  ends_on: string | null;
  repeats_yearly: boolean;
  early_bird_starts_on: string | null;
  early_bird_ends_on: string | null;
  ticket_starts_on: string | null;
  ticket_ends_on: string | null;
  ticket_url: string | null;
  price_note: string | null;
  is_published: boolean;
  /** 포스터 — 어드민에서 올린 book-event-posters 버킷 공개 주소(20261205050000) */
  poster_url: string | null;
};

export const BOOK_EVENT_COLUMNS =
  'id, kind, title, summary, place, link_url, starts_on, ends_on, repeats_yearly, early_bird_starts_on, early_bird_ends_on, ticket_starts_on, ticket_ends_on, ticket_url, price_note, is_published, poster_url';

export const BOOK_EVENT_KIND_LABEL: Record<BookEventKind, string> = {
  event: '행사',
  exhibition: '전시',
  day: '기념일',
};
