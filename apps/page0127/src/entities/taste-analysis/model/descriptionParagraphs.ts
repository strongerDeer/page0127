/**
 * AI 성향 설명(300~500자) → 읽기 좋은 문단들.
 *
 * 왜 화면에서 나누나: AI 가 한 덩어리로 주는 글을 그대로 그리면 폰 한 화면이 회색 글자로 꽉 찬다.
 * 저장된 글은 고치지 않고(옛 분석도 같은 규칙으로 바로 좋아진다) 그릴 때만 나눈다.
 *
 * - AI 가 빈 줄로 문단을 나눠 줬으면 그대로 따른다
 * - 아니면 문장 끝(. ! ?)에서 끊어, 문단이 TARGET 글자쯤 되면 넘긴다
 * - 강조 표시(**굵게**, ==형광펜==)가 열린 채로는 끊지 않는다 — 짝이 갈라지면 기호가 글자로 보인다
 */

const TARGET = 110;
const MARKERS = /\*\*|==/g;

/** 열린 강조 표시가 있는지 — 기호 수가 홀수면 아직 닫히지 않았다 */
const hasOpenMarker = (text: string) =>
  (text.match(/\*\*/g)?.length ?? 0) % 2 === 1 ||
  (text.match(/==/g)?.length ?? 0) % 2 === 1;

/** 그래도 짝이 안 맞는 문단은 기호를 지운다(글이 깨져 보이는 것보다 강조가 빠지는 게 낫다) */
const dropBrokenMarkers = (text: string) =>
  hasOpenMarker(text) ? text.replace(MARKERS, '') : text;

/**
 * 강조 표시가 하나도 없는 글(옛 분석)이면 『책 제목』만 굵게 — 근거 책과 글이 이어져 보이게.
 * AI 가 표시를 넣어 준 글은 건드리지 않는다(이중 강조 방지).
 */
export const emphasizeBookTitles = (text: string): string =>
  /\*\*|==/.test(text) ? text : text.replace(/『[^』\n]+』/g, '**$&**');

export const toDescriptionParagraphs = (text: string): string[] => {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const blocks = trimmed
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
  if (blocks.length > 1) return blocks.map(dropBrokenMarkers);

  const sentences = blocks[0].split(/(?<=[.!?])\s+/);
  const paragraphs: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    current = current ? `${current} ${sentence}` : sentence;
    if (current.length >= TARGET && !hasOpenMarker(current)) {
      paragraphs.push(current);
      current = '';
    }
  }
  if (current) {
    // 꼬리가 너무 짧으면 앞 문단에 붙인다 — 한 줄짜리 외톨이 문단 방지
    const last = paragraphs.length - 1;
    if (last >= 0 && current.length < TARGET / 3) {
      paragraphs[last] = `${paragraphs[last]} ${current}`;
    } else {
      paragraphs.push(current);
    }
  }
  return paragraphs.map(dropBrokenMarkers);
};
