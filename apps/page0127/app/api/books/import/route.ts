import { after, NextRequest, NextResponse } from 'next/server';

import { getBookProvider } from '@/shared/api/book-provider';
import { checkYes24SpineOnServer } from '@/shared/api/book-provider/checkYes24SpineOnServer';
import { createAdminClient } from '@/shared/config/supabase/admin';
import { revalidateBookInfoPages } from '@/shared/lib/cache/revalidateBookInfoPages';
import { missingSpineCandidate } from '@/shared/lib/spineImage';

import {
  canCheckCatalogRevision,
  catalogSeriesColumns,
  fillProviderCatalogSeries,
} from '@/entities/book/api/ensureProviderCatalog';
import { warmSpine } from '@/entities/book/api/warmShelfImage';
import {
  buildOwnedFilter,
  toOwnedKeySet,
} from '@/entities/book/model/ownedKeys';

import { MAX_IMPORT_ROWS } from '@/features/book-import/model/limits';
import { mapWithLimit } from '@/features/book-import/model/mapWithLimit';
import { parseImportPayload } from '@/features/book-import/model/parseImportPayload';

import { getCurrentUser, getSupabaseClient } from '../../_helpers/auth';
import { errorResponse, successResponse } from '../../_helpers/response';
import { syncBingoRegistration } from '../../_helpers/syncBingoRegistration';

import type { ProviderBook } from '@/entities/book';
import type {
  ImportBookPayload,
  ImportResponse,
  ImportSaveOmission,
} from '@/features/book-import/model/types';

const PROVIDER_CONCURRENCY = 4;
/** 응답 뒤 책등 확인 — YES24 이미지 서버에 한꺼번에 몰리지 않게 */
const SPINE_CHECK_CONCURRENCY = 4;

export const maxDuration = 60;

/**
 * POST /api/books/import
 * 확인 화면에서 고른 책들을 한 번에 서재에 담는다
 *
 * POST /api/books 를 여러 번 부르지 않고 따로 둔 이유:
 * - 레이트 리밋 — 표준 등급이 분당 60회라 중복 확인+등록을 권마다 하면 30권도 못 넘긴다
 * - 활동 기록 — 한 권 담기는 "완독했어요" 활동을 남기는데, 지난 독서 기록 50권을 옮기면
 *   팔로워 스트림이 같은 시각의 50줄로 덮인다. 옮겨 온 기록은 지금 일어난 일이 아니므로
 *   활동을 남기지 않는다.
 *
 * 책 정보는 ISBN 으로 서버가 공급자에서 다시 받는다 (types.ts 의 ImportBookPayload 참고).
 * 이미 서재에 있는 책은 건너뛴다 — 재독은 한 권 등록 화면에서 회차를 확인하며 담는다.
 */
export async function POST(request: NextRequest) {
  try {
    const { user, error: authError } = await getCurrentUser();
    if (authError) return authError;
    const userId = user!.id;

    const body = (await request.json().catch(() => null)) as {
      books?: unknown;
    } | null;
    const payload = parseImportPayload(body?.books, MAX_IMPORT_ROWS);
    if (!payload) return errorResponse('담을 책 목록이 올바르지 않아요.', 400);

    const provider = getBookProvider();
    const fetched = await mapWithLimit(payload, PROVIDER_CONCURRENCY, (item) =>
      provider.getByIsbn(item.isbn).catch((error: unknown) => {
        console.warn('일괄 등록 상세 조회 실패:', error);
        return null;
      })
    );
    const omitted: ImportSaveOmission[] = [];
    const pairs = payload.flatMap((item, i) => {
      const book = fetched[i];
      if (book) return [{ item, book }];
      omitted.push({ isbn: item.isbn, reason: 'lookupFailed' });
      return [];
    });

    const supabase = await getSupabaseClient();
    const existing = await findExistingKeys(
      supabase,
      userId,
      pairs.map((p) => p.book)
    );
    if (!existing)
      return importSaveError('서재를 확인하지 못했어요.', omitted, pairs);

    const fresh = pairs.filter(({ item, book }) => {
      if (
        !existing.has(book.isbn) &&
        !existing.has(book.providerItemId ?? '')
      ) {
        return true;
      }
      omitted.push({ isbn: item.isbn, reason: 'existing' });
      return false;
    });

    if (fresh.length === 0) {
      return successResponse(summarizeImport(0, omitted));
    }

    // 공용 카탈로그 — 이미 있는 책은 그대로 둔다 (한 권 등록의 23505 무시와 같은 뜻)
    const { data: insertedCatalog, error: globalError } =
      await createAdminClient()
        .from('global_books')
        .upsert(
          fresh.map(({ book }) => toGlobalBookRow(book)),
          { onConflict: 'isbn', ignoreDuplicates: true }
        )
        .select('isbn');
    if (globalError) {
      console.error('일괄 등록 global_books 동기화 실패:', globalError);
    }

    const { data, error } = await supabase
      .from('books')
      .insert(fresh.map(({ item, book }) => toBookRow(userId, item, book)))
      .select(
        'id, isbn, is_public, spine_image, source, provider_item_id, title, cover_image, user_id, status, completed_date, completed_year, created_at'
      );

    if (error) {
      // 한 번에 넣으므로 실패하면 전부 안 담긴 것이다 — 일부만 담겼다고 말하지 않는다
      console.error('일괄 등록 실패:', error.code);
      return importSaveError('책을 담지 못했어요.', omitted, fresh);
    }

    await syncBingoRegistration(supabase, userId, data);
    const savedIsbns = new Set(data.map(({ isbn }) => isbn));
    const newlyCataloged = new Set(
      (insertedCatalog ?? []).map(({ isbn }) => isbn)
    );
    const seriesEditions = fresh.filter(
      ({ book }) =>
        savedIsbns.has(book.isbn) &&
        (canCheckCatalogRevision(book) ||
          (!newlyCataloged.has(book.isbn) && book.series))
    );
    if (seriesEditions.length > 0) {
      after(async () => {
        await mapWithLimit(seriesEditions, PROVIDER_CONCURRENCY, ({ book }) =>
          fillProviderCatalogSeries(book.isbn, book)
        );
      });
    }
    for (const { item, book } of fresh) {
      if (!savedIsbns.has(book.isbn)) {
        omitted.push({ isbn: item.isbn, reason: 'saveFailed' });
      }
    }

    // 브라우저가 확인하지 못한 책등은 응답을 보낸 뒤 서버에서 다시 본다.
    // 폰 데이터에서 1200px 책등 확인이 끊겨 빈 책등으로 남던 것(2026-11-04)과 같은 이유다.
    // 기다리지 않으므로 담기 응답은 늦어지지 않는다(after).
    const ready = data.filter((row) => row.is_public && row.spine_image);
    if (ready.length)
      after(async () => {
        await mapWithLimit(ready, SPINE_CHECK_CONCURRENCY, async (row) =>
          warmSpine(row)
        );
      });
    const unchecked = data.flatMap((row) => {
      const url = missingSpineCandidate(row);
      return url ? [{ id: row.id, url, book: row }] : [];
    });
    if (unchecked.length > 0) {
      after(async () => {
        await mapWithLimit(unchecked, SPINE_CHECK_CONCURRENCY, async (row) => {
          if ((await checkYes24SpineOnServer(row.url)) !== 'real') return;
          const { error: spineError } = await supabase
            .from('books')
            .update({ spine_image: row.url })
            .eq('id', row.id)
            .eq('user_id', userId)
            .is('spine_image', null);
          if (!spineError)
            await warmSpine({ ...row.book, spine_image: row.url });
          if (spineError)
            console.warn('일괄 등록 책등 채우기 실패:', spineError.message);
        });
      });
    }

    revalidateBookInfoPages();
    return successResponse(summarizeImport(data.length, omitted), 201);
  } catch {
    return errorResponse('책을 담는 중 오류가 발생했어요.');
  }
}

const summarizeImport = (
  added: number,
  omitted: ImportSaveOmission[]
): ImportResponse => {
  const skipped = omitted.filter(({ reason }) => reason === 'existing').length;
  return { added, skipped, failed: omitted.length - skipped, omitted };
};

const importSaveError = (
  error: string,
  omitted: ImportSaveOmission[],
  unsaved: { item: ImportBookPayload }[]
) => {
  const failed = unsaved.map(({ item }): ImportSaveOmission => ({
    isbn: item.isbn,
    reason: 'saveFailed',
  }));
  return NextResponse.json(
    { error, result: summarizeImport(0, [...omitted, ...failed]) },
    { status: 500 }
  );
};

/** 서재에 이미 있는 isbn·상품번호 모음. 조회 실패면 null (중복을 만들 수 있으니 담지 않는다) */
const findExistingKeys = async (
  supabase: Awaited<ReturnType<typeof getSupabaseClient>>,
  userId: string,
  books: ProviderBook[]
): Promise<Set<string> | null> => {
  const filter = buildOwnedFilter(books);
  if (!filter) return new Set();
  const { data, error } = await supabase
    .from('books')
    .select('isbn, provider_item_id')
    .eq('user_id', userId)
    .or(filter);
  if (error) {
    console.error('일괄 등록 중복 확인 실패:', error);
    return null;
  }
  return toOwnedKeySet(data);
};

const toGlobalBookRow = (book: ProviderBook) => ({
  review_status: 'approved',
  isbn: book.isbn,
  title: book.title,
  sub_title: book.subTitle,
  source: book.source,
  provider_item_id: book.providerItemId,
  author: book.author,
  publisher: book.publisher,
  ...catalogSeriesColumns(book),
  cover_image: book.coverImage,
  spine_image: null,
  description: book.description,
  pub_date: book.pubDate,
  category: book.category,
  // 서점 쪽수 — 책 상세 "분야 · 쪽수" 줄(getByIsbn 은 detail=Y 라 쪽수가 온다)
  page_count: book.page && book.page > 0 ? book.page : null,
});

/** 한 권 등록(books/add)이 만드는 행과 같은 모양 — 다른 점은 사용자 입력이 표에서 왔다는 것뿐이다 */
const toBookRow = (
  userId: string,
  item: ImportBookPayload,
  book: ProviderBook
) => {
  const completed = item.status === 'completed';
  // 인생책은 완독한 책만, 별점은 5 — 등록 폼·봉투 완독 RPC 와 같은 규칙
  const lifeBook = completed && item.is_life_book;
  return {
    user_id: userId,
    isbn: book.isbn,
    title: book.title,
    sub_title: book.subTitle,
    source: book.source,
    provider_item_id: book.providerItemId,
    author: book.author,
    publisher: book.publisher,
    cover_image: book.coverImage,
    // 브라우저가 진짜 책등인지 확인한 것만 담는다 (spineImage.ts — YES24 는 없는 책등도 200 을 준다)
    spine_image: item.spine_ok ? book.spineImage : null,
    description: book.description,
    pub_date: book.pubDate,
    category: book.category,
    page_count: book.page,
    read_count: 1,
    status: item.status,
    is_public: item.is_public,
    start_date: item.start_date,
    // 완독일·연도는 완독일 때만 의미가 있다 — 읽는 중인 책에 완독일이 붙으면 그해 책장에 잡힌다
    completed_date: completed ? item.completed_date : null,
    completed_year:
      completed && !item.completed_date ? item.completed_year : null,
    rating: lifeBook ? 5 : completed ? item.rating : null,
    is_life_book: lifeBook,
    one_line_review: item.one_line_review,
    // books 트리거가 메모를 소유자만 읽을 수 있는 book_memos로 옮긴다.
    personal_memo: item.personal_memo,
    tags: item.tags,
  };
};
