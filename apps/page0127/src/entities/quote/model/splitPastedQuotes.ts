import { normalizeQuoteText, QUOTE_MAX_PAGE } from './quoteInput';

/**
 * 노션 등에 모아 둔 문장 묶음을 문장 하나하나로 나눈다 (한꺼번에 붙여넣기).
 *
 * 순수 함수라 미리보기(브라우저)와 테스트가 같은 규칙을 쓴다. 저장은 여전히
 * 서버 액션의 parseQuoteInput 이 한 번 더 검사한다 — 이 함수는 "제안"일 뿐이다.
 *
 * 나누는 순서
 * 1. 쪽수만 있는 줄(`265`, `295-296`, `p.42`, `42쪽`)이 하나라도 있으면
 *    그 줄부터 다음 쪽수 줄 또는 `---` 전까지가 문장 하나다. 빈 줄로는 나누지 않는다
 *    (한 인용이 여러 문단인 경우가 많아서).
 * 2. 쪽수 줄이 없으면 빈 줄마다, 빈 줄도 없으면 줄마다 나눈다. `---` 는 언제나 경계다.
 * 3. 조각마다 서식 기호(** <u> 등)·줄머리 기호(- • 1.)·감싼 따옴표를 지우고,
 *    문장 앞뒤의 쪽수 표기(p.42, (63) …)를 떼어 쪽수로 쓴다.
 */
export type PastedQuote = { text: string; page: number | null };

// ── 줄 판별 ─────────────────────────────────────────────

/** `---` `***` `___` — 노션 구분선을 복사하면 이렇게 들어온다 */
const SEPARATOR_LINE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;

/**
 * 쪽수만 있는 줄 — `265` `295-296` `295~296` `p.42` `p 42` `42p` `42쪽` `(42)`.
 * 범위는 앞 쪽만 쓴다(HJ 결정 2026-12-04). `1.` 처럼 점으로 끝나는 줄은 목록 번호라 아니다.
 */
const PAGE_LINE =
  /^\s*[([]?\s*(?:p\.?\s*)?(\d{1,5})(?:\s*[-~–—]\s*\d{1,5})?\s*(?:p|쪽)?\s*[)\]]?\s*$/i;

const isBlank = (line: string) => line.trim() === '';

const toPage = (digits: string | undefined): number | null => {
  if (!digits) return null;
  const page = Number(digits);
  return page >= 1 && page <= QUOTE_MAX_PAGE ? page : null;
};

const pageOfLine = (line: string): number | null | undefined => {
  const match = PAGE_LINE.exec(line);
  return match ? toPage(match[1]) : undefined;
};

// ── 조각 다듬기 ─────────────────────────────────────────

/** 노션 서식 기호 — 글만 남긴다. 굵게(**)·밑줄(<u>)·취소선(~~)·코드(`) */
const stripFormatting = (line: string): string =>
  line
    .replace(/<\/?(?:u|b|i|s|em|strong|mark|span)(?:\s[^>]*)?>/gi, '')
    .replace(/\*\*|__|~~|`/g, '');

/** 줄머리 기호 — `- ` `• ` `· ` `* ` `> ` `1. ` `1) ` */
const LIST_MARKER = /^\s*(?:[-•·*>]|\d{1,3}[.)])\s+/;

/** 문장 앞뒤 쪽수 표기 — 앞: `p.42 ` `42쪽 ` / 뒤: ` p.42` ` 42쪽` ` (63)` ` [63]` */
const PAGE_RANGE = String.raw`(\d{1,5})(?:\s*[-~–—]\s*\d{1,5})?`;
const LEADING_PAGE = new RegExp(
  String.raw`^\s*(?:p\.?\s*${PAGE_RANGE}|${PAGE_RANGE}\s*(?:p|쪽))(?:\s*[:.)\-–—]\s*|\s+)`,
  'i'
);
const TRAILING_PAGE = new RegExp(
  String.raw`(?:\s*[,·\-–—]?\s*(?:p\.?\s*${PAGE_RANGE}|${PAGE_RANGE}\s*(?:p|쪽))|\s*[([]\s*(?:p\.?\s*)?${PAGE_RANGE}\s*(?:p|쪽)?\s*[)\]])\s*$`,
  'i'
);

/** 숫자 앞 글자가 영문이면(`chap 3`, `top 10p`) 쪽수가 아니다 — 앞에 공백·줄머리일 때만 */
const takePage = (
  text: string
): { text: string; page: number | null } | null => {
  const lead = LEADING_PAGE.exec(text);
  if (lead) {
    const rest = text.slice(lead[0].length);
    if (rest.trim()) return { text: rest, page: toPage(lead[1] ?? lead[2]) };
  }
  const trail = TRAILING_PAGE.exec(text);
  if (trail && trail.index > 0) {
    const rest = text.slice(0, trail.index);
    // "1984년" 처럼 숫자 뒤에 다른 글자가 붙으면 정규식이 애초에 맞지 않는다.
    // 영문 단어 끝의 p(`help 42`)는 \b 가 없어 걸릴 수 있으니 앞 글자를 본다.
    const before = rest.slice(-1);
    if (rest.trim() && !/[A-Za-z]/.test(before))
      return {
        text: rest,
        page: toPage(trail[1] ?? trail[2] ?? trail[3]),
      };
  }
  return null;
};

const WRAPPING_QUOTES = [
  ['“', '”'],
  ['"', '"'],
  ['‘', '’'],
  ["'", "'"],
  ['「', '」'],
  ['『', '』'],
] as const;

/** 문장 전체를 감싼 따옴표 한 겹만 벗긴다. 안에 같은 따옴표가 또 있으면 대사라 그대로 둔다 */
const stripWrappingQuotes = (text: string): string => {
  for (const [open, close] of WRAPPING_QUOTES) {
    if (text.length > 2 && text.startsWith(open) && text.endsWith(close)) {
      const inner = text.slice(open.length, -close.length);
      if (inner.includes(open) || inner.includes(close)) return text;
      return inner.trim();
    }
  }
  return text;
};

/** 생략 표시만 있는 조각(`…`, `...`)은 문장이 아니다. 문장 사이에 있으면 글로 남긴다 */
const ELLIPSIS_ONLY = /^[\s.…·]*$/;

/**
 * 줄 묶음 → 저장할 문장 하나. 문단 사이 빈 줄은 줄바꿈 하나로 줄인다
 * (카드·목록에서 문단은 보이되 세로로 너무 길어지지 않게).
 */
const toQuote = (lines: string[], page: number | null): PastedQuote | null => {
  const cleaned = lines
    .map((line) => stripFormatting(line).replace(LIST_MARKER, '').trimEnd())
    .filter((line) => !isBlank(line));
  let text = normalizeQuoteText(cleaned.join('\n'));
  if (ELLIPSIS_ONLY.test(text)) return null;

  let found = page;
  if (found === null) {
    const taken = takePage(text);
    if (taken) {
      text = normalizeQuoteText(taken.text);
      found = taken.page;
    }
  }
  text = stripWrappingQuotes(text);
  if (ELLIPSIS_ONLY.test(text)) return null;
  return { text, page: found };
};

// ── 나누기 ─────────────────────────────────────────────

type Chunk = { lines: string[]; page: number | null };

/** 쪽수 줄이 있을 때 — 쪽수 줄이 새 문장을 연다 */
const chunksByPageLines = (lines: string[]): Chunk[] => {
  const chunks: Chunk[] = [];
  let current: Chunk = { lines: [], page: null };
  const flush = () => {
    chunks.push(current);
    current = { lines: [], page: null };
  };
  for (const line of lines) {
    if (SEPARATOR_LINE.test(line)) {
      flush();
      continue;
    }
    const page = pageOfLine(line);
    if (page !== undefined) {
      flush();
      current.page = page;
      continue;
    }
    current.lines.push(line);
  }
  flush();
  return chunks;
};

/** 쪽수 줄이 없을 때 — 빈 줄(없으면 줄바꿈)과 `---` 로 나눈다 */
const chunksByBlankLines = (lines: string[]): Chunk[] => {
  const hasBlank = lines.some(isBlank);
  const chunks: Chunk[] = [];
  let current: string[] = [];
  const flush = () => {
    chunks.push({ lines: current, page: null });
    current = [];
  };
  for (const line of lines) {
    if (SEPARATOR_LINE.test(line) || isBlank(line)) {
      flush();
      continue;
    }
    current.push(line);
    if (!hasBlank) flush();
  }
  flush();
  return chunks;
};

export const splitPastedQuotes = (raw: string): PastedQuote[] => {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const hasPageLines = lines.some((line) => pageOfLine(line) !== undefined);
  const chunks = hasPageLines
    ? chunksByPageLines(lines)
    : chunksByBlankLines(lines);

  return chunks
    .map((chunk) => toQuote(chunk.lines, chunk.page))
    .filter((quote): quote is PastedQuote => quote !== null);
};

// ── 미리보기에서 손보기 ─────────────────────────────────

/** [위와 합치기] — i 번째를 바로 위 문장 끝에 붙인다. 쪽수는 위 문장 것을 먼저 쓴다 */
export const mergeWithPrevious = (
  quotes: PastedQuote[],
  index: number
): PastedQuote[] => {
  if (index <= 0 || index >= quotes.length) return quotes;
  const prev = quotes[index - 1]!;
  const cur = quotes[index]!;
  const merged: PastedQuote = {
    text: `${prev.text}\n${cur.text}`,
    page: prev.page ?? cur.page,
  };
  return [...quotes.slice(0, index - 1), merged, ...quotes.slice(index + 1)];
};

/**
 * [여기서 나누기] — i 번째 문장을 글자 위치 at 에서 둘로 가른다.
 * 뒤 조각은 쪽수가 없다고 본다(다른 쪽일 수 있어서). 한쪽이 비면 그대로 둔다.
 */
export const splitQuoteAt = (
  quotes: PastedQuote[],
  index: number,
  at: number
): PastedQuote[] => {
  const cur = quotes[index];
  if (!cur) return quotes;
  const head = normalizeQuoteText(cur.text.slice(0, at));
  const tail = normalizeQuoteText(cur.text.slice(at));
  if (!head || !tail) return quotes;
  return [
    ...quotes.slice(0, index),
    { text: head, page: cur.page },
    { text: tail, page: null },
    ...quotes.slice(index + 1),
  ];
};
