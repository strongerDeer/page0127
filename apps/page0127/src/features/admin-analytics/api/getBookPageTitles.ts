import { createAnonClient } from '@/shared/config/supabase/anon';
import { adminPagePath } from '@/shared/lib/admin/pageReference';

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** 보고서의 공개 책 페이지에서 제목을 읽는다. 조회할 수 없으면 화면에서 페이지 유형을 쓴다. */
export async function getBookPageTitles(
  paths: string[]
): Promise<Map<string, string>> {
  const records = new Map<string, string>();
  const catalog = new Map<string, string>();
  for (const raw of paths) {
    const path = adminPagePath(raw);
    if (!path) continue;
    const [first, second, third, extra] = path.slice(1).split('/');
    if (
      first === 'books' &&
      second === 'info' &&
      third &&
      !extra &&
      UUID.test(third)
    ) {
      catalog.set(path, third.toLowerCase());
    } else if (second && !third && UUID.test(second)) {
      records.set(path, second.toLowerCase());
    }
  }
  if (records.size === 0 && catalog.size === 0) return new Map();

  try {
    const client = createAnonClient();
    const [publicBooks, catalogBooks] = await Promise.all([
      records.size
        ? client
            .from('books')
            .select('id,title')
            .eq('is_public', true)
            .in('id', [...new Set(records.values())])
        : null,
      catalog.size
        ? client
            .from('global_books')
            .select('id,title')
            .eq('review_status', 'approved')
            .in('id', [...new Set(catalog.values())])
        : null,
    ]);
    const titles = new Map<string, string>();
    const publicTitles = new Map(
      (publicBooks?.data ?? []).map((book) => [book.id, book.title])
    );
    const catalogTitles = new Map(
      (catalogBooks?.data ?? []).map((book) => [book.id, book.title])
    );
    for (const [path, id] of records) {
      const title = publicTitles.get(id);
      if (title) titles.set(path, `책 기록 · ${title}`);
    }
    for (const [path, id] of catalog) {
      const title = catalogTitles.get(id);
      if (title) titles.set(path, `책 정보 · ${title}`);
    }
    return titles;
  } catch {
    return new Map();
  }
}
