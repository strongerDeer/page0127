import type { Book } from '@/entities/book';
import type { PublicTasteHistoryItem } from '@/entities/taste-analysis/types';

export type LibraryTasteBook = Pick<
  Book,
  'id' | 'title' | 'author' | 'cover_image' | 'provider_item_id'
> & { topic: string | null };

export type LibraryTaste = {
  id: string;
  createdAt: string;
  headline: string | null;
  topics: string[];
  books: LibraryTasteBook[];
};

// 주인에게는 비공개 근거도 돌아온다. 양쪽 모두 현재 공개 완독한 기록만 쓰고
// 저장 당시의 제목·설명과 전체 분석 이력은 프로필로 보내지 않는다.
export const libraryTaste = (
  latest: PublicTasteHistoryItem | undefined,
  ownerId: string,
  shelf: Book[]
): LibraryTaste | null => {
  if (!latest) return null;
  const topics = [...new Set(latest.liked_topics ?? [])].slice(0, 3);
  const evidence = latest.evidence ?? [];
  const candidates = new Map<string, Book>();
  if (evidence.length) {
    const ids = new Set(evidence.map((item) => item.book_id));
    for (const book of shelf) {
      if (
        ids.has(book.id) &&
        book.user_id === ownerId &&
        book.is_public &&
        !book.is_masked &&
        book.status === 'completed'
      ) {
        candidates.set(book.id, book);
      }
    }
  }

  const books: LibraryTasteBook[] = [];
  const picked = new Set<string>();
  // 화면의 태그마다 한 권을 우선 배치하고, 남은 자리는 분석 순서대로 채운다.
  for (const topic of [...topics, null]) {
    for (const item of evidence) {
      if (books.length === 3) break;
      if (topic && !item.topics?.includes(topic)) continue;
      const book = candidates.get(item.book_id);
      if (!book || picked.has(book.isbn || book.id)) continue;
      picked.add(book.isbn || book.id);
      const { id, title, author, cover_image, provider_item_id } = book;
      books.push({
        id,
        title,
        author,
        cover_image,
        provider_item_id,
        topic: topic ?? topics.find((t) => item.topics?.includes(t)) ?? null,
      });
      if (topic) break;
    }
  }
  return {
    id: latest.id,
    createdAt: latest.created_at,
    headline: latest.headline?.trim() || null,
    topics,
    books,
  };
};
