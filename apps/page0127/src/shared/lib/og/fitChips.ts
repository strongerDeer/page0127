import { textWidth } from './theme';

/**
 * 한 줄에 **통째로** 들어가는 칩만 고른다 — 칩 글자를 말줄임하지 않는다.
 *
 * 예전엔 주제 칩을 8글자에서 잘라 "#UX·프로덕트 디…"처럼 거의 늘 말줄임으로 나갔다(2026-12-04 점검).
 * 잘린 칩은 무슨 주제인지 안 읽혀서, 차라리 들어가는 만큼만 온전히 보여 준다(앞 순서가 더 중요한 주제).
 * 폭은 한글 글자 수 × 글자 크기로 어림한다(무게 500~700 한글은 글자 크기와 거의 같다).
 */
export const fitChips = (
  topics: readonly string[],
  {
    maxWidth,
    fontSize,
    paddingX,
    gap,
    limit = 3,
  }: {
    maxWidth: number;
    fontSize: number;
    paddingX: number;
    gap: number;
    limit?: number;
  }
): string[] => {
  const picked: string[] = [];
  let used = 0;
  for (const topic of topics.slice(0, limit)) {
    const chip = textWidth(`#${topic}`) * fontSize + paddingX * 2;
    const next = used + (picked.length > 0 ? gap : 0) + chip;
    if (next > maxWidth) break;
    picked.push(topic);
    used = next;
  }
  return picked;
};
