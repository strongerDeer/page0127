export const READING_TRENDS_SLUG = 'reading-trends-2026';
export const READING_TRENDS_MARKER = '[[독서트렌드2026-v23]]';
const PARAGRAPH = /^\[\[문단:(\d{1,2})\]\]$/;

export type ReadingTrendsProse = Record<number, string>;

export const readReadingTrendsDraft = (
  slug: string,
  body: string
): ReadingTrendsProse | null => {
  if (slug !== READING_TRENDS_SLUG) return null;
  const [marker, ...lines] = body.trimStart().split(/\r?\n/);
  if (marker.trim() !== READING_TRENDS_MARKER) return null;

  const sections = new Map<number, string[]>();
  let current: string[] | undefined;
  for (const line of lines) {
    const match = PARAGRAPH.exec(line.trim());
    if (match) {
      const number = Number(match[1]);
      current = [];
      sections.set(number, current);
    } else {
      current?.push(line);
    }
  }
  return Object.fromEntries(
    [...sections].map(([number, text]) => [number, text.join('\n').trim()])
  );
};
