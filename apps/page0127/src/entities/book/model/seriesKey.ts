/**
 * 같은 시리즈인지 알아보는 키 — 제목 끝의 권 번호만 떼고 저자와 합친다.
 *
 * 왜 필요한가(2026-12-11): 서점 책에는 시리즈 칸이 없어서 『나루토』 49권이 서로 다른 49권으로 셌다.
 * 취향 분석(AI)은 최근 40권을 보는데 한 시리즈가 그 칸을 독점했고, "한 작가를 따라 읽는 사람"도
 * 같은 저자 3권만으로 열렸다. DB 칸을 새로 만드는 대신 제목 규칙으로 보기 단계에서만 묶는다 —
 * 틀려도 책이 사라지지 않고 묶음만 달라진다.
 *
 * 규칙은 일부러 좁다. 권 번호로 보는 것은 **공백·괄호 뒤에 홀로 붙은 끝 숫자**뿐이라
 * `1984`·`1Q84`·`Catch-22`·`사피엔스 2.0` 같은 제목은 그대로 둔다.
 * 저자 정보가 없으면 번호도 떼지 않는다 — 제목만으로 다른 책을 한데 묶지 않으려고.
 */

/** 끝의 "(완결)" "(개정판)" 같은 꼬리표. 숫자만 든 괄호 "(49)"는 권 번호라 남긴다 */
const TRAILING_NOTE = /\s*[(\[][^)\]]*[)\]]\s*$/;

/**
 * 끝의 권 번호 — 앞이 처음·공백·여는 괄호·한글일 때만('나루토49').
 * 영문·기호에 붙은 숫자(1Q84, Catch-22)는 제목의 일부라 건드리지 않는다. Vol.3 · v3 · No.3 · #3 · 제3권 · 3권 · 3화 · (3)
 * 세 자리까지만 본다(연도 같은 4자리 숫자는 권 번호가 아니다).
 */
const VOLUME_TAIL =
  /(?<![^\s(\[가-힣])(vol(?:ume)?\.?\s*|v\.?\s*|no\.?\s*|#\s*|제\s*)?(\d{1,3})\s*(권|화|부|편)?\s*[)\]]?\s*$/i;

const squash = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

const stripVolume = (title: string): string => {
  let rest = title.trim();
  const withoutNote = rest.replace(TRAILING_NOTE, (note) =>
    /^\s*[(\[]\s*\d+\s*[)\]]\s*$/.test(note) ? note : ''
  );
  if (squash(withoutNote)) rest = withoutNote;
  const withoutVolume = rest.replace(VOLUME_TAIL, '');
  // 번호를 떼고 아무 글자도 안 남으면(1984) 제목 자체가 숫자다 — 그대로 둔다
  return squash(withoutVolume) ? withoutVolume : rest;
};

export const seriesKey = (title: string, author: string | null): string => {
  const authorKey = squash(author ?? '');
  // 저자를 모르면 번호를 떼지 않는다 → 같은 제목(같은 책)끼리만 같은 키
  const titleKey = squash(authorKey ? stripVolume(title) : title);
  return `${titleKey}|${authorKey}`;
};

// 일반판과 권 번호를 공유하는 표시만 제거한다. 합본·박스 세트·별도 판형은 추측하지 않는다.
const EDITION_TAIL =
  /(?:\s*[([]\s*(?:완결|개정증보판|개정판|증보판|초판|재판)\s*[)\]]|\s+(?:완결|개정증보판|개정판|증보판|초판|재판))+$/u;

/** 배지에서는 저자와 제목 꼬리에서 확인할 수 있는 양의 정수 권 번호를 요구한다. */
export const numberedSeriesVolume = (title: string, author: string | null) => {
  const authorKey = squash(author ?? '');
  if (!authorKey) return null;

  const normalized = title.normalize('NFKC').trim().replace(EDITION_TAIL, '');
  const match = VOLUME_TAIL.exec(normalized);
  if (!match) return null;

  const [, prefix, digits, unit] = match;
  const volume = Number(digits);
  // 회차·부·편은 한 권을 가리킨다는 보장이 없다.
  if (volume === 0 || (unit && unit !== '권')) return null;

  const beforeVolume = normalized.slice(0, match.index);
  if (/[)\]]$/.test(normalized) && !/[(\[]\s*$/.test(beforeVolume)) {
    return null;
  }

  // '문제 2'의 '제'처럼 제목에 붙어 있으면 '제2권' 접두사로 지우지 않는다.
  const attachedJe = prefix?.trim() === '제' && /[가-힣]$/u.test(beforeVolume);
  const name = (attachedJe ? beforeVolume + prefix : beforeVolume)
    .replace(/[(\[]\s*$/, '')
    .trim()
    .replace(EDITION_TAIL, '');
  // 독립된 숫자 제목과 '1 - 3권'처럼 여러 권을 한 번에 표시한 제목을 제외한다.
  if (!/\p{L}/u.test(name) || /\d\s*[-–—~.,/]\s*$/u.test(name)) return null;

  return {
    key: `${squash(name)}|${authorKey}`,
    volume,
    explicit: Boolean(unit || (prefix && !attachedJe)),
  };
};

export type SeriesGroup<T> = { key: string; books: T[] };

/** 시리즈끼리 묶는다 — 묶음 순서는 처음 나온 순서, 묶음 안 순서는 입력 순서 */
export const groupBySeries = <
  T extends { title: string; author: string | null },
>(
  books: T[]
): SeriesGroup<T>[] => {
  const groups = new Map<string, SeriesGroup<T>>();
  for (const book of books) {
    const key = seriesKey(book.title, book.author);
    const group = groups.get(key);
    if (group) group.books.push(book);
    else groups.set(key, { key, books: [book] });
  }
  return [...groups.values()];
};
