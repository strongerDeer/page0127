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

export const updateReadingTrendsParagraph = (
  body: string,
  paragraph: number,
  value: string
): string => {
  const lines = body.split(/(?<=\n)/);
  let start = -1;
  let end = lines.length;
  for (const [index, line] of lines.entries()) {
    const marker = PARAGRAPH.exec(line.trim());
    if (Number(marker?.[1]) === paragraph) {
      start = index + 1;
      end = lines.length;
    } else if (marker && start !== -1 && end === lines.length) {
      end = index;
    }
  }

  const previous = start === -1 ? '' : lines.slice(start, end).join('');
  const next = value
    .replace(/\r\n/g, '\n')
    .trim()
    .split('\n')
    .map((line) =>
      PARAGRAPH.test(line.trim()) ? line.replace('[', '\\[') : line
    )
    .join('\n');
  if (start !== -1 && previous.trim().replace(/\r\n/g, '\n') === next) {
    return body;
  }
  const lineBreak = body.includes('\r\n') ? '\r\n' : '\n';
  const content = next.replaceAll('\n', lineBreak);
  if (start === -1) {
    return [body, '', `[[문단:${paragraph}]]`, content, ''].join(lineBreak);
  }
  // Keep the untouched separators, including the line ending of the marker.
  const prefix = lines.slice(0, start).join('');
  const suffix = lines.slice(end).join('');
  const leading = previous.match(/^[\t ]*(?:\r?\n[\t ]*)*/)?.[0] ?? '';
  const trailing = previous.trim()
    ? (previous.match(/[\t \r\n]*$/)?.[0] ?? '')
    : suffix
      ? lineBreak + lineBreak
      : '';
  return (
    prefix +
    (prefix.endsWith('\n') ? '' : lineBreak) +
    (content
      ? leading + content + (trailing || (suffix ? lineBreak : ''))
      : trailing) +
    suffix
  );
};
