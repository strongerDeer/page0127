import { Suspense } from 'react';

import { Button } from '@repo/ui';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@repo/ui';
import { PageContainer, PageHeader } from '@repo/ui';

import { createClient } from '@/shared/config/supabase/server';
import { TrackOnMount } from '@/shared/lib/analytics/TrackOnMount';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { applyTokenSearch } from '@/shared/lib/tokenSearch';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { catalogVisibilityFilter } from '@/entities/book/api/catalogVisibility';
import {
  type CatalogPage,
  getCachedCatalogPage,
} from '@/entities/book/api/getCachedCatalogPage';
import { getStoryBooks } from '@/entities/book/api/getStoryBooks';
import { BOOK_SEARCH_FIELDS } from '@/entities/book/model/bookSearch';
import { toCatalogCacheKey } from '@/entities/book/model/catalogPageCache';
import { storyPage } from '@/entities/book/model/storyOrder';

import { BookListItem } from '@/widgets/book/ui/BookListItem';
import { BookstoreSearchSection } from '@/widgets/book/ui/BookstoreSearchSection';
import { BookWishlistButton } from '@/widgets/book/ui/BookWishlistButton';
import { CatalogGrid } from '@/widgets/book/ui/CatalogGrid';
import { CatalogGridSkeleton } from '@/widgets/book/ui/CatalogGridSkeleton';

import { getBooksAllCanonical } from './canonical';

import type { GlobalBook } from '@/entities/book';
import type { Metadata } from 'next';

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

/**
 * 검색 결과에 뜨는 제목·설명.
 *
 * 지금까지는 루트 레이아웃 값을 그대로 써서 **랜딩과 똑같은 제목**으로 색인되고
 * 있었다. 같은 제목이 여러 개면 검색엔진이 어느 쪽을 보여줄지 못 고르고,
 * 사용자도 결과 목록에서 구분하지 못한다.
 *
 * 이 페이지는 로그인 없이 열리는 카탈로그라 SEO 자산 1순위다.
 */
export const generateMetadata = async (props: {
  searchParams: SearchParams;
}): Promise<Metadata> => {
  // 2페이지 이후는 자기 주소가 canonical — 이유는 canonical.ts 참고
  const canonical = getBooksAllCanonical(await props.searchParams);

  return {
    title: '전체 도서 | page0127.',
    description:
      'page0127.에 기록된 책을 책 이야기순·최신순·제목순으로 한눈에 둘러보세요. 책마다 누가 읽었고 어떤 문장을 남겼는지 볼 수 있고, 마음에 드는 책은 내 책장에 꽂아 둘 수 있어요.',
    alternates: { canonical },
    openGraph: {
      title: '전체 도서 | page0127.',
      description: 'page0127.에 기록된 책을 한눈에 둘러보세요.',
      url: canonical,
    },
    // 루트 레이아웃의 twitter 제목(홈 문구)이 물려 오지 않게 이 페이지 제목을 적는다
    twitter: {
      card: 'summary_large_image',
      title: '전체 도서 | page0127.',
      description: 'page0127.에 기록된 책을 한눈에 둘러보세요.',
    },
  };
};

async function CatalogResults({
  searching,
  books,
  storyLinks,
  userId,
  supabase,
}: {
  searching: boolean;
  books: GlobalBook[];
  storyLinks: Map<string, string>;
  userId?: string;
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  // 현재 페이지의 서재 상태만 한 번에 읽는다. 비로그인 방문자는 공용 목록만 읽는다.
  const myBooks =
    userId && books.length > 0
      ? await supabase
          .from('books')
          .select('isbn, status')
          .eq('user_id', userId)
          .in(
            'isbn',
            books.map(({ isbn }) => isbn)
          )
      : null;
  const myReadIsbns = new Set<string>();
  const myReadingIsbns = new Set<string>();
  const myWishlistIsbns = new Set<string>();
  for (const { isbn, status } of myBooks?.data ?? []) {
    if (status === 'completed') myReadIsbns.add(isbn);
    if (status === 'reading') myReadingIsbns.add(isbn);
    if (status === 'want_to_read') myWishlistIsbns.add(isbn);
  }

  return (
    <CatalogGrid searching={searching}>
      {books.map((book, index) => (
        <div className='flex min-w-0 flex-col text-center' key={book.id}>
          <BookListItem
            book={book}
            catalogIndex={index}
            isReadProp={myReadIsbns.has(book.isbn)}
            isReadingProp={myReadingIsbns.has(book.isbn)}
          />
          <div className='mt-auto flex flex-wrap items-center justify-center gap-2 pt-2'>
            {(myWishlistIsbns.has(book.isbn) ||
              (!myReadIsbns.has(book.isbn) &&
                !myReadingIsbns.has(book.isbn))) && (
              <BookWishlistButton
                key={`${userId ?? 'guest'}:${myWishlistIsbns.has(book.isbn)}`}
                book={{
                  isbn: book.isbn,
                  provider_item_id: book.provider_item_id,
                  source: book.source,
                  title: book.title,
                  author: book.author,
                  publisher: book.publisher,
                  cover_image: book.cover_image,
                  spine_image: book.spine_image,
                  pub_date: book.pub_date,
                  category: book.category,
                }}
                viewerId={userId ?? null}
                isWishlisted={myWishlistIsbns.has(book.isbn)}
                isRecorded={
                  myReadIsbns.has(book.isbn) || myReadingIsbns.has(book.isbn)
                }
                isUnavailable={Boolean(myBooks?.error)}
              />
            )}
            {storyLinks.has(book.id) && (
              <IntentPrefetchLink
                className='inline-flex min-h-9 items-center text-sm font-semibold text-primary hover:underline'
                aria-label={book.title + ' 책 이야기 읽기'}
                href={'/blog/' + storyLinks.get(book.id)}
              >
                책 이야기 →
              </IntentPrefetchLink>
            )}
          </div>
        </div>
      ))}
    </CatalogGrid>
  );
}

export default async function GlobalBooksPage(props: {
  searchParams: SearchParams;
}) {
  const searchParams = await props.searchParams;
  const requested = Number(searchParams.page);
  const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
  // 한 페이지 개수는 격자 열 수(2·3·4·6) 모두로 나눠떨어져야 마지막 줄이 비지 않는다.
  // 서버는 화면 폭을 모르니 열 수에 맞춰 바꾸지 않고 공배수(24)로 고정한다.
  // 예전 20권은 6열에서 6+6+6+2 → 마지막 줄 4칸이 비었다(2026-11-16 HJ).
  const limit = 24;

  // GNB 검색폼(GET /books/all?q=...)에서 넘어온 검색어.
  // 쉼표·괄호를 지우지 않는다 — 지우면 "세네카, 오늘을…" 같은 제목을 붙여 넣었을 때
  // DB 제목과 한 글자 달라져 0건이 된다. 필터 주입은 applyTokenSearch 의 따옴표 처리가 막는다.
  const q =
    typeof searchParams.q === 'string'
      ? searchParams.q.trim().slice(0, 200)
      : '';
  // 정렬·페이지 링크에 검색어를 유지시키는 쿼리 조각
  const qParam = q ? `&q=${encodeURIComponent(q)}` : '';

  const sort =
    searchParams.sort === 'title'
      ? 'title'
      : q || searchParams.sort === 'created_at'
        ? 'created_at'
        : 'story';
  const order =
    sort === 'story'
      ? 'desc'
      : searchParams.order === 'asc' ||
          (sort === 'title' && !searchParams.order)
        ? 'asc'
        : 'desc';
  const column = sort === 'story' ? 'created_at' : sort;
  const [supabase, user, entries] = await Promise.all([
    createClient(),
    getCurrentUser(),
    getStoryBooks().catch((error) => {
      console.warn('[books/all] 공개 글 연결 조회 실패', error);
      return [];
    }),
  ]);
  const storyLinks = new Map(entries.map(({ book, slug }) => [book.id, slug]));
  const featured = sort === 'story' ? entries.map(({ book }) => book) : [];
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  // 비로그인 + 검색 없음 + 앞쪽 페이지 → 캐시된 목록(1시간, 책이 바뀌면 바로 버림).
  // DB 대기(약 0.9초)가 사라져 스켈레톤 다음 진짜 목록이 곧바로 뜬다 — LCP(저자 글자)가 여기 있다.
  // 이유와 캐시하지 않는 경우는 getCachedCatalogPage.ts · catalogPageCache.ts 참고.
  const cacheKey = toCatalogCacheKey({
    isLoggedIn: Boolean(user),
    q,
    page,
    sort: column,
    order,
    limit,
  });

  let booksQuery = supabase
    .from('global_books')
    .select('*', {
      count: 'exact',
    })
    .eq('review_status', 'approved')
    // 직접 등록 책은 등록한 사람에게만
    .or(catalogVisibilityFilter(user?.id));
  // 검색어의 단어가 모두 (제목·저자·출판사에) 들어간 책 — "세네카 오늘", "한강 소년"도 찾는다
  booksQuery = applyTokenSearch(booksQuery, q, BOOK_SEARCH_FIELDS);
  booksQuery = booksQuery
    .order(column, { ascending: order === 'asc' })
    .order('id', { ascending: false })
    .range(Math.max(0, from - featured.length), to);
  // 캐시를 못 읽으면(데이터 캐시·DB 일시 오류) 그 요청만 바로 DB 에 묻는다
  const loadBooks = async (): Promise<CatalogPage & { failed?: boolean }> => {
    if (cacheKey) {
      try {
        return await getCachedCatalogPage(cacheKey, featured.length);
      } catch (error) {
        console.error(
          '[books/all] 캐시 목록 실패, 직접 조회:',
          error instanceof Error ? error.message : error
        );
      }
    }
    const { data, count, error } = await booksQuery;
    return {
      books: (data as GlobalBook[] | null) ?? [],
      count,
      failed: Boolean(error),
    };
  };

  const booksRes = await loadBooks();
  const books = featured.length
    ? storyPage(booksRes.books, featured, from, limit)
    : booksRes.books;

  const totalPages = booksRes.count ? Math.ceil(booksRes.count / limit) : 0;

  return (
    <PageContainer>
      {q && page === 1 && (
        <TrackOnMount
          key={q}
          event={
            booksRes.failed
              ? 'catalog_search_failed'
              : books.length
                ? 'catalog_search'
                : 'catalog_search_empty'
          }
          params={{ location: 'catalog' }}
        />
      )}
      <div className='mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
        <PageHeader
          className='min-w-0 flex-1 [overflow-wrap:anywhere]'
          title={q ? `'${q}' 검색 결과` : '전체 도서'}
          description={
            q
              ? `${(booksRes.count ?? 0).toLocaleString()}권을 찾았어요.`
              : booksRes.count
                ? `${booksRes.count.toLocaleString()}권이 등록돼 있어요.`
                : '아직 등록된 책이 없어요.'
          }
        />

        {/* 정렬 옵션 (간단하게 구현) */}
        <div className='flex flex-wrap shrink-0 gap-1'>
          {!q && (
            <Button
              asChild
              variant={sort === 'story' ? 'secondary' : 'ghost'}
              size='sm'
            >
              <IntentPrefetchLink
                href='?sort=story'
                aria-current={sort === 'story' ? 'page' : undefined}
              >
                책 이야기순
              </IntentPrefetchLink>
            </Button>
          )}
          <Button
            asChild
            variant={sort === 'created_at' ? 'secondary' : 'ghost'}
            size='sm'
          >
            <IntentPrefetchLink href={`?sort=created_at&order=desc${qParam}`}>
              최신순
            </IntentPrefetchLink>
          </Button>
          <Button
            asChild
            variant={sort === 'title' ? 'secondary' : 'ghost'}
            size='sm'
          >
            <IntentPrefetchLink href={`?sort=title&order=asc${qParam}`}>
              제목순
            </IntentPrefetchLink>
          </Button>
        </div>
      </div>

      {/* 검색 결과 없음 — 막다른 길이 아니라 아래 서점 결과로 이어진다 */}
      {q && books.length === 0 && (
        <p className='rounded-lg border border-line bg-card px-6 py-8 text-center text-sm text-text-subtle [overflow-wrap:anywhere]'>
          {`page0127.에 기록된 '${q}' 책은 아직 없어요.`}
        </p>
      )}

      {books.length > 0 && (
        <Suspense
          key={JSON.stringify([page, q, sort, order])}
          fallback={<CatalogGridSkeleton count={books.length} />}
        >
          <CatalogResults
            searching={Boolean(q)}
            storyLinks={storyLinks}
            books={books}
            userId={user?.id}
            supabase={supabase}
          />
        </Suspense>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className='mt-12 flex justify-center'>
          <Pagination>
            <PaginationContent>
              {page > 1 && (
                <PaginationItem>
                  <PaginationPrevious
                    href={`?page=${page - 1}&sort=${sort}&order=${order}${qParam}`}
                  />
                </PaginationItem>
              )}

              {/* 간단한 페이지네이션: 현재 페이지 주변만 표시하거나 전체 표시 (여기선 간단히) */}
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const p = i + 1; // 1, 2, 3, 4, 5... (Logic needs improvement for large pages, but keeping simple)
                // Improved logic for sliding window could go here, but for now simple 1-5 or based on current
                return (
                  <PaginationItem key={p}>
                    <PaginationLink
                      href={`?page=${p}&sort=${sort}&order=${order}${qParam}`}
                      isActive={page === p}
                    >
                      {p}
                    </PaginationLink>
                  </PaginationItem>
                );
              })}

              {page < totalPages && (
                <PaginationItem>
                  <PaginationNext
                    href={`?page=${page + 1}&sort=${sort}&order=${order}${qParam}`}
                  />
                </PaginationItem>
              )}
            </PaginationContent>
          </Pagination>
        </div>
      )}

      {/* 우리 서재에 없어도 서점에서 찾아 바로 기록할 수 있게 — 첫 페이지에서만 */}
      {q && page === 1 && (
        <BookstoreSearchSection
          key={q}
          query={q}
          excludeIsbns={books.map((book) => book.isbn)}
        />
      )}
    </PageContainer>
  );
}
