/** 저자 뒤에 붙는 역할 말 — YES24 저자 값 끝에 온다("고명환 저", "… 공저") */
const ROLE = /\s*(공저|저|지음|글|엮음|편저|편)$/;

/**
 * 공유 이미지용 짧은 저자 줄.
 *
 * YES24 저자 값은 "김상기,배문교,이동현,… 공저"처럼 쉼표 뒤 띄어쓰기 없이 길게 온다.
 * 이미지 한 줄에서는 말줄임으로 끝나 읽히지 않아서(2026-12-04 점검):
 * - 한 명: 그대로("고명환 저")
 * - 두 명: 쉼표 뒤 띄어 쓰기("김상기, 배문교 공저")
 * - 세 명 이상: "김상기 외 6명"
 * 옮긴이 등 '/' 뒤는 뗀다 — 이미지에서는 지은이만 말한다.
 */
export const toShortAuthor = (author: string): string => {
  const main = author.split('/')[0].trim();
  const role = main.match(ROLE)?.[1] ?? null;
  const names = main
    .replace(ROLE, '')
    .split(/\s*,\s*/)
    .map((name) => name.trim())
    .filter(Boolean);

  if (names.length === 0) return author.trim();
  if (names.length >= 3) return `${names[0]} 외 ${names.length - 1}명`;
  const joined = names.join(', ');
  return role ? `${joined} ${role}` : joined;
};
