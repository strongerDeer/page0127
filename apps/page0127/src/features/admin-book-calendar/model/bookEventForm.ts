import type { BookEventKind, BookEventRow } from '@/entities/book-calendar';

/**
 * 어드민 폼 값 — 입력 칸은 모두 문자열(날짜는 input type=date 의 'YYYY-MM-DD').
 * 저장 전에 toBookEventRow 가 DB 규칙(마이그레이션 CHECK)과 같은 검사를 먼저 한다
 * — DB 에러 문구("violates check constraint …")보다 무엇을 고칠지 알려 주는 문구가 낫다.
 */
export type BookEventFields = {
  kind: BookEventKind;
  title: string;
  summary: string;
  place: string;
  link_url: string;
  starts_on: string;
  ends_on: string;
  repeats_yearly: boolean;
  early_bird_starts_on: string;
  early_bird_ends_on: string;
  ticket_starts_on: string;
  ticket_ends_on: string;
  ticket_url: string;
  price_note: string;
  is_published: boolean;
  /** 포스터 — 업로드 버튼이 채운다(직접 입력 칸 없음) */
  poster_url: string;
};

export type BookEventInsert = Omit<BookEventRow, 'id'>;

export const EMPTY_BOOK_EVENT_FIELDS: BookEventFields = {
  kind: 'event',
  title: '',
  summary: '',
  place: '',
  link_url: '',
  starts_on: '',
  ends_on: '',
  repeats_yearly: false,
  early_bird_starts_on: '',
  early_bird_ends_on: '',
  ticket_starts_on: '',
  ticket_ends_on: '',
  ticket_url: '',
  price_note: '',
  // 새 줄은 꺼 둔 채 — 다 채우고 확인한 뒤 켠다
  is_published: false,
  poster_url: '',
};

export const rowToFields = (r: BookEventRow): BookEventFields => ({
  kind: r.kind,
  title: r.title,
  summary: r.summary,
  place: r.place ?? '',
  link_url: r.link_url ?? '',
  starts_on: r.starts_on,
  ends_on: r.ends_on ?? '',
  repeats_yearly: r.repeats_yearly,
  early_bird_starts_on: r.early_bird_starts_on ?? '',
  early_bird_ends_on: r.early_bird_ends_on ?? '',
  ticket_starts_on: r.ticket_starts_on ?? '',
  ticket_ends_on: r.ticket_ends_on ?? '',
  ticket_url: r.ticket_url ?? '',
  price_note: r.price_note ?? '',
  is_published: r.is_published,
  poster_url: r.poster_url ?? '',
});

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS: readonly BookEventKind[] = ['event', 'exhibition', 'day'];

const text = (v: string) => v.trim() || null;
const date = (v: string, label: string): string | null => {
  const t = v.trim();
  if (!t) return null;
  if (!DATE_RE.test(t) || Number.isNaN(Date.parse(t)))
    throw new Error(`${label} 날짜 형식이 이상해요`);
  return t;
};
const httpsUrl = (v: string, label: string): string | null => {
  const t = v.trim();
  if (!t) return null;
  if (!/^https:\/\/\S+$/.test(t))
    throw new Error(`${label}는 https:// 로 시작해야 해요`);
  return t;
};
const maxLen = (v: string | null, n: number, label: string) => {
  if (v && v.length > n) throw new Error(`${label}는 ${n}자까지예요`);
  return v;
};
const notBefore = (a: string | null, b: string | null, msg: string) => {
  if (a && b && b < a) throw new Error(msg);
};

/** 폼 → 저장할 줄. 규칙에 어긋나면 고칠 곳을 알려 주는 Error 를 던진다 */
export const toBookEventRow = (f: BookEventFields): BookEventInsert => {
  if (!KINDS.includes(f.kind)) throw new Error('종류를 골라 주세요');
  const title = maxLen(text(f.title), 80, '이름');
  if (!title) throw new Error('이름을 적어 주세요');
  const starts_on = date(f.starts_on, '시작');
  if (!starts_on) throw new Error('시작 날짜를 골라 주세요');
  const ends_on = date(f.ends_on, '끝');
  notBefore(starts_on, ends_on, '끝 날짜가 시작보다 빨라요');

  const repeats_yearly = Boolean(f.repeats_yearly);
  if (repeats_yearly && ends_on) {
    const oneYearLater = new Date(`${starts_on}T00:00:00Z`);
    oneYearLater.setUTCFullYear(oneYearLater.getUTCFullYear() + 1);
    if (ends_on >= oneYearLater.toISOString().slice(0, 10))
      throw new Error('매년 반복은 1년보다 짧은 기간만 돼요');
  }

  const ticket = {
    early_bird_starts_on: date(f.early_bird_starts_on, '얼리버드 시작'),
    early_bird_ends_on: date(f.early_bird_ends_on, '얼리버드 마감'),
    ticket_starts_on: date(f.ticket_starts_on, '예매 시작'),
    ticket_ends_on: date(f.ticket_ends_on, '예매 마감'),
    ticket_url: httpsUrl(f.ticket_url, '예매 링크'),
    price_note: maxLen(text(f.price_note), 80, '가격 메모'),
  };
  const hasTicket = Object.values(ticket).some((v) => v !== null);
  if (hasTicket && (f.kind === 'day' || repeats_yearly))
    throw new Error(
      '예매 칸은 해마다 반복하지 않는 행사·전시에만 쓸 수 있어요'
    );
  notBefore(
    ticket.early_bird_starts_on,
    ticket.early_bird_ends_on,
    '얼리버드 마감이 시작보다 빨라요'
  );
  notBefore(
    ticket.ticket_starts_on,
    ticket.ticket_ends_on,
    '예매 마감이 시작보다 빨라요'
  );

  return {
    kind: f.kind,
    title,
    summary: maxLen(f.summary.trim(), 200, '소개') ?? '',
    place: maxLen(text(f.place), 80, '장소'),
    link_url: httpsUrl(f.link_url, '공식 링크'),
    starts_on,
    ends_on,
    repeats_yearly,
    ...ticket,
    is_published: Boolean(f.is_published),
    // 포스터는 https 검사 대신 서버 액션이 '우리 버킷 주소인지'를 본다(assertOwnPoster) —
    // 로컬 Supabase 는 http://127.0.0.1 이라 https 로 묶으면 맥 미리보기에서 못 올린다(12/5)
    poster_url: text(f.poster_url),
  };
};
