/**
 * 책 제목 괄호(『』「」)가 붙은 어절을 한 덩어리로 자른다.
 *
 * 왜: 아이폰 Safari 는 word-break: keep-all 이어도 여는 괄호 『 바로 뒤에서 줄을 바꿨다
 * ("2024년 2월 『" / "어린 왕자, …" — HJ 캡처 2026-11-30). 괄호가 붙은 어절만 nowrap 으로 묶으면
 * 괄호가 혼자 줄 끝·줄 첫머리에 남지 않는다. 제목 전체를 묶지 않는 이유는 긴 제목이 화면 밖으로 넘치기 때문.
 *
 * 예: "2월 『어린 왕자』라니" → ["2월 ", {『어린}, " ", {왕자』라니}]
 */
export type BracketPart = { text: string; nowrap: boolean };

const BRACKET_TOKEN = /\S*[『』「」]\S*/g;

export const splitBracketTokens = (text: string): BracketPart[] => {
  const parts: BracketPart[] = [];
  let last = 0;
  for (const m of text.matchAll(BRACKET_TOKEN)) {
    const start = m.index ?? 0;
    if (start > last)
      parts.push({ text: text.slice(last, start), nowrap: false });
    parts.push({ text: m[0], nowrap: true });
    last = start + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), nowrap: false });
  return parts;
};
