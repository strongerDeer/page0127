import { getBookProvider } from '@/shared/api/book-provider';
import { checkYes24SpineOnServer } from '@/shared/api/book-provider/checkYes24SpineOnServer';
import {
  isOtherSeriesFormat,
  isSeriesBundle,
  matchNumberedCatalogEdition,
  numberedSeriesTitle,
} from '@/shared/api/book-provider/seriesEdition.mjs';
import { providerSeriesColumns } from '@/shared/api/book-provider/yes24Series.mjs';
import { createAdminClient } from '@/shared/config/supabase/admin';
import { missingSpineCandidate } from '@/shared/lib/spineImage';

import { verifiedBookSeries } from '../model/verifiedBookSeries';

import type { ProviderBook } from '@/shared/api/book-provider';

/** Use verified ISBN data for earlier editions already identified before provider metadata. */
export function catalogSeriesColumns(book: ProviderBook) {
  const known = verifiedBookSeries(book.isbn);
  const series = known
    ? { id: null, name: known.name, volume: known.volume ?? null }
    : book.series;
  const columns = providerSeriesColumns(series, book.publisher);
  return !series && revisedVolume(book)
    ? { ...columns, series_checked_at: null }
    : columns;
}

function revisedVolume(book: ProviderBook) {
  if (
    book.source !== 'yes24' ||
    book.series ||
    book.hasSeriesPayload ||
    !book.publisher?.trim() ||
    !book.author?.trim() ||
    verifiedBookSeries(book.isbn) ||
    isSeriesBundle(book.title) ||
    isOtherSeriesFormat(book.title)
  )
    return null;
  const title = numberedSeriesTitle(book.title);
  return title?.revised ? title.volume : null;
}

export const canCheckCatalogRevision = (book: ProviderBook) =>
  revisedVolume(book) !== null;

async function resolveCatalogSeries(
  client: ReturnType<typeof createAdminClient>,
  book: ProviderBook
) {
  const volume = revisedVolume(book);
  if (!volume) return catalogSeriesColumns(book);
  const { data, error } = await client
    .from('global_books')
    .select(
      'title,author,series_publisher,series_name,series_volume,series_provider_id'
    )
    .eq('source', 'yes24')
    .eq('review_status', 'approved')
    .eq('publisher', book.publisher)
    .eq('author', book.author)
    .eq('series_volume', volume)
    .not('series_provider_id', 'is', null)
    .neq('isbn', book.isbn)
    .limit(21)
    .abortSignal(AbortSignal.timeout(1500));

  // Keep the ISBN registrable and leave a failed lookup eligible for retry.
  if (error) return catalogSeriesColumns(book);
  const matches = new Map<number, NonNullable<ProviderBook['series']>>();
  if (data.length <= 20) {
    for (const row of data) {
      const match = matchNumberedCatalogEdition(row, book);
      if (match) matches.set(match.id, match);
    }
  }
  return providerSeriesColumns(
    matches.size === 1 ? matches.values().next().value : null,
    book.publisher
  );
}

// 카탈로그의 치수 열은 정수(mm)로 저장한다.
const catalogMillimeters = (value: number | null | undefined) => {
  const rounded = Math.round(value ?? 0);
  return rounded > 0 && rounded <= 32767 ? rounded : null;
};

type EnsureOptions = {
  /**
   * 새로 넣는 책의 책등도 서버에서 확인해 함께 저장한다.
   *
   * 왜 옵션인가: 사용자가 책을 담는 길(/api/books)은 담은 뒤 서재 책(books)의 책등을
   * 따로 확인하고, 그 값이 트리거로 global_books 에도 옮겨진다. 거기서 또 기다리면
   * 등록 응답만 최대 8초 늦어진다. 그래서 그 확인을 거치지 않는 길 — 어드민이 문장 책을
   * 전체 도서에 한꺼번에 넣을 때 — 만 켠다(2026-11-20, 홈 케미 그림 책등이 전부 비었던 원인).
   */
  withSpine?: boolean;
};

/**
 * 책등 후보를 서버에서 확인한다 — 진짜 책등일 때만 주소, 아니면 null(비워 두면 백필·서재 확인이 다시 채운다).
 * YES24 는 책등이 없어도 200 에 회색 그림을 주므로 checkYes24SpineOnServer 가 크기·바이트로 판정한다.
 */
const verifiedSpine = async (book: {
  source: string | null;
  providerItemId: string | null;
}): Promise<string | null> => {
  const candidate = missingSpineCandidate({
    spine_image: null,
    source: book.source,
    provider_item_id: book.providerItemId,
  });
  if (!candidate) return null;
  return (await checkYes24SpineOnServer(candidate)) === 'real'
    ? candidate
    : null;
};

/**
 * 공용 도서(global_books)에 이 ISBN 이 없으면 서점 원본으로 넣는다.
 *
 * - 이미 있으면 true (아무것도 안 함)
 * - 서점에서 찾아 넣었으면 true
 * - 서점에 없는 책이면 false — 호출하는 쪽이 직접 등록으로 넘어갈지 정한다
 *
 * 직접 등록(/api/books manual)이 이 함수를 먼저 부르는 이유: 서점에 있는 진짜 ISBN 이
 * 직접 등록(검수 대기)으로 먼저 들어가면 isbn UNIQUE 때문에 그 자리를 차지해,
 * 이후 그 책을 담는 모든 사람이 검수 대기·비공개로 묶인다(ISBN 선점, 2026-12-07).
 */
export async function tryProviderCatalog(
  isbn: string,
  { withSpine = false }: EnsureOptions = {}
): Promise<boolean> {
  const client = createAdminClient();
  const { data, error } = await client
    .from('global_books')
    .select('id')
    .eq('isbn', isbn)
    .maybeSingle();
  if (error) throw new Error('도서 정보를 확인하지 못했어요.');
  if (data) return true;
  const verified = await getBookProvider().getByIsbn(isbn);
  if (!verified) return false;
  const spineImage = withSpine ? await verifiedSpine(verified) : null;
  const { error: insertError } = await client.from('global_books').insert({
    isbn: verified.isbn,
    title: verified.title,
    sub_title: verified.subTitle,
    source: verified.source,
    provider_item_id: verified.providerItemId,
    author: verified.author,
    publisher: verified.publisher,
    ...(await resolveCatalogSeries(client, verified)),
    cover_image: verified.coverImage,
    // 책등을 확인하지 않은 길은 지금처럼 비워 둔다(위 withSpine 주석)
    ...(spineImage ? { spine_image: spineImage } : {}),
    description: verified.description,
    pub_date: verified.pubDate,
    category: verified.category,
    // 쪽수는 detail=Y 상세에서만 온다(getByIsbn). 책 상세 "분야 · 쪽수" 줄이 기록 없는 책에도 보이게(2026-12-04)
    page_count: verified.page && verified.page > 0 ? verified.page : null,
    width_mm: catalogMillimeters(verified.dimensions?.width),
    height_mm: catalogMillimeters(verified.dimensions?.height),
    thickness_mm: catalogMillimeters(verified.dimensions?.thickness),
    review_status: 'approved',
  });
  if (insertError && insertError.code !== '23505')
    throw new Error('도서 정보 저장에 실패했어요.');
  return true;
}

/** Fill only a still-unchecked approved edition. */
export async function fillProviderCatalogSeries(
  isbn: string,
  supplied?: ProviderBook
) {
  try {
    const book =
      supplied ??
      (await getBookProvider().getByIsbn(isbn, AbortSignal.timeout(4000)));
    if (!book || book.isbn !== isbn) return;
    const client = createAdminClient();
    const columns = await resolveCatalogSeries(client, book);
    if (!columns.series_checked_at) return;
    const { error } = await client
      .from('global_books')
      .update(columns)
      .eq('isbn', isbn)
      .eq('source', 'yes24')
      .eq('review_status', 'approved')
      .is('series_checked_at', null)
      .is('series_name', null);
    if (error) console.warn('공용 도서 시리즈 정보 저장 실패:', error.code);
  } catch {
    console.warn('공용 도서 시리즈 조회 실패');
  }
}

/** 새 등록과 '책 다시 선택' 모두 서버가 공급자의 원본 서지 정보를 확인한다. */
export async function ensureProviderCatalog(
  isbn: string,
  options: EnsureOptions = {}
): Promise<void> {
  if (!(await tryProviderCatalog(isbn, options)))
    throw new Error('도서 정보를 찾지 못했어요. 직접 등록을 이용해 주세요.');
}
