/**
 * HTML 엔티티 디코더 · HTML → 순수 텍스트 정제
 *
 * 알라딘 API가 주는 책 소개에는 `&lt;이동진의 파이아키아&gt;`처럼
 * HTML 엔티티가 이스케이프된 채로 들어왔고, YES24는 `<b>…</b>`·`<br>` 같은
 * 태그를 그대로 담아 보낸다.
 *
 * 원칙: 외부 응답은 **들어오는 곳(공급자 mapper)에서 한 번** 순수 텍스트로 바꿔
 * 저장한다. 화면은 `{text}`로만 그리고 React의 자동 이스케이프에 맡긴다
 * (dangerouslySetInnerHTML로 HTML을 신뢰하지 않는다 — XSS).
 */
const ENTITIES: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&amp;': '&',
};

/**
 * 화면에 보여주기 직전 엔티티를 되돌린다. (React가 어차피 재이스케이프하므로 안전)
 * 저장 단계에서 정제되기 전의 옛 데이터가 남아 있을 수 있어 화면 쪽에도 남겨 둔다.
 */
export const decodeHtmlEntities = (text: string): string =>
  text.replace(/&(?:lt|gt|quot|#39|apos|nbsp|amp);/g, (m) => ENTITIES[m] ?? m);

/** `&#8220;`·`&#x201C;` 같은 숫자 엔티티 — 유효한 코드포인트만 바꾸고 나머지는 그대로 둔다 */
const decodeNumericEntities = (text: string): string =>
  text.replace(/&#(x[0-9a-f]+|\d+);/gi, (m, code: string) => {
    const n =
      code[0] === 'x' || code[0] === 'X'
        ? parseInt(code.slice(1), 16)
        : parseInt(code, 10);
    return Number.isFinite(n) && n > 0 && n <= 0x10ffff
      ? String.fromCodePoint(n)
      : m;
  });

/**
 * 공급자가 준 HTML 조각을 순수 텍스트로 바꾼다.
 *
 * 순서가 중요하다:
 * 1. 줄을 만드는 태그(`<br>`, `</p>`, `</div>`, `</li>`)를 먼저 줄바꿈으로 바꾼다
 *    → 화면은 `whitespace-pre-line`이라 줄바꿈이 그대로 살아난다.
 * 2. 나머지 태그는 지운다. `<` 바로 뒤가 영문자·`/`인 것만 태그로 본다
 *    → `<이동진의 파이아키아>` 같은 한글 꺾쇠 제목은 지워지지 않는다.
 * 3. **태그를 지운 뒤에** 엔티티를 되돌린다. 거꾸로 하면 `&lt;b&gt;`(글자로
 *    보여 줘야 할 꺾쇠)가 `<b>`가 되어 2단계에서 함께 지워진다.
 *    `&amp;`는 마지막에 — `&amp;lt;`가 `<`까지 두 번 풀리지 않게.
 * 4. 빈 줄이 3개 이상 이어지면 2개로 줄이고 앞뒤 공백을 다듬는다.
 */
export const htmlToPlainText = (html: string): string => {
  const withBreaks = html
    .replace(/\r\n?/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, '\n');

  const stripped = withBreaks.replace(/<\/?[a-zA-Z][^<>]*>/g, '');

  const decoded = decodeNumericEntities(stripped)
    .replace(/&(?:lt|gt|quot|apos|nbsp);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&amp;/g, '&');

  return decoded
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};
