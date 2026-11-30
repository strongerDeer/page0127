/**
 * 서점 데이터의 저자 칸을 JSON-LD 용 사람 이름으로 나눈다.
 *
 * 저자 칸은 역할 표기가 섞인 원문이다.
 *   "김금희 (지은이)"
 *   "로버트 루트번스타인, 미셸 루트번스타인 (지은이), 박종성 (옮긴이)"
 *   "패트릭 브링리 저/김희정,조현주 역"
 * 그대로 Person.name 에 넣으면 검색엔진이 "김금희 (지은이)"라는 사람으로 읽는다.
 * 화면·DB 는 원문 그대로 두고, 검색엔진이 읽는 JSON-LD 에서만 다듬는다(HJ 2026-11-30 A안).
 *
 * 규칙: 역할 표기는 그 앞에 쉼표로 이어진 이름들 전체에 붙는다(알라딘 표기 방식).
 * 역할 표기가 없는 이름은 지은이로 본다.
 */

export type BookCredits = { authors: string[]; translators: string[] };

const AUTHOR_ROLES = new Set([
  '지은이',
  '저',
  '지음',
  '글',
  '원저',
  '원작',
  '엮은이',
  '엮음',
  '편',
  '편저',
  '글·그림',
]);
const TRANSLATOR_ROLES = new Set(['옮긴이', '역', '옮김', '번역', '역자']);

/** "김금희 (지은이)" → ['김금희', '지은이'], "김희정 역" → ['김희정', '역'], "김금희" → ['김금희', null] */
const splitRole = (token: string): [string, string | null] => {
  const paren = token.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (paren) return [paren[1].trim(), paren[2].replace(/\s+/g, '')];
  const suffix = token.match(/^(.*\S)\s+(\S+)$/);
  if (suffix) {
    const role = suffix[2];
    if (AUTHOR_ROLES.has(role) || TRANSLATOR_ROLES.has(role))
      return [suffix[1].trim(), role];
  }
  return [token.trim(), null];
};

export const parseBookCredits = (raw: string | null): BookCredits => {
  const authors: string[] = [];
  const translators: string[] = [];
  if (!raw?.trim()) return { authors, translators };

  // 역할이 나올 때까지 기다리는 이름들
  let pending: string[] = [];
  const assign = (role: string | null) => {
    if (role === null || AUTHOR_ROLES.has(role)) authors.push(...pending);
    else if (TRANSLATOR_ROLES.has(role)) translators.push(...pending);
    // 그림·감수·사진 등은 Book 의 author/translator 가 아니라 뺀다
    pending = [];
  };

  for (const token of raw.split(/[,，/]/)) {
    const [name, role] = splitRole(token.replace(/\s+/g, ' '));
    if (name) pending.push(name);
    if (role !== null) assign(role);
  }
  assign(null);

  const unique = (names: string[]) => [...new Set(names)];
  return { authors: unique(authors), translators: unique(translators) };
};

/** schema.org Person — 한 명이면 객체, 여러 명이면 배열. 없으면 undefined */
export const toPersons = (names: string[]) => {
  if (names.length === 0) return undefined;
  const people = names.map((name) => ({ '@type': 'Person' as const, name }));
  return people.length === 1 ? people[0] : people;
};
