import type {
  AutobiographyChapter,
  AutobiographyContent,
  AutobiographyFacts,
} from './types';

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

/**
 * AI 응답 → 저장할 글. AI 답을 그대로 믿지 않는다.
 *
 * - 장은 장부에 있는 해만, 장부 순서대로 남긴다(지어낸 해·빠진 해를 막는다)
 * - 전환점은 장부에 있는 책 key 이면서 **그해 책**일 때만 남긴다
 * - 작가 한 줄은 장부의 작가 이름일 때만 남긴다
 * - 제목·본문이 비면 null — 라우트가 실패로 처리한다(빈 자서전을 저장하지 않는다)
 */
export const toAutobiographyContent = (
  raw: unknown,
  facts: AutobiographyFacts
): AutobiographyContent | null => {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;

  const bookYear = new Map(facts.books.map((book) => [book.key, book.year]));
  const rawChapters = Array.isArray(data.chapters) ? data.chapters : [];
  const chapterByYear = new Map<number, AutobiographyChapter>();

  for (const item of rawChapters) {
    if (!item || typeof item !== 'object') continue;
    const chapter = item as Record<string, unknown>;
    const year = Number(chapter.year);
    if (chapterByYear.has(year)) continue;
    if (!facts.years.some((y) => y.year === year)) continue;

    const paragraphs = (
      Array.isArray(chapter.paragraphs) ? chapter.paragraphs : []
    )
      .map(text)
      .filter(Boolean);
    const title = text(chapter.title);
    if (!title || paragraphs.length === 0) continue;

    const key = text(chapter.turning_point_key);
    const validKey = bookYear.get(key) === year ? key : null;

    chapterByYear.set(year, {
      year,
      title,
      paragraphs,
      turningPointKey: validKey,
      turningPointNote: validKey
        ? text(chapter.turning_point_note) || null
        : null,
    });
  }

  const chapters = facts.years.flatMap((y) => {
    const chapter = chapterByYear.get(y.year);
    return chapter ? [chapter] : [];
  });

  const authorNames = new Set(facts.authors.map((a) => a.author));
  const authorNotes = (
    Array.isArray(data.author_notes) ? data.author_notes : []
  ).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const note = item as Record<string, unknown>;
    const author = text(note.author);
    const body = text(note.note);
    return authorNames.has(author) && body ? [{ author, note: body }] : [];
  });

  const title = text(data.title);
  const lead = text(data.lead);
  // 장이 절반도 안 남았으면 글이 성립하지 않는다
  if (!title || !lead || chapters.length < Math.ceil(facts.years.length / 2)) {
    return null;
  }

  return {
    title,
    lead,
    chapters,
    authorNotes,
    closing: text(data.closing),
  };
};
