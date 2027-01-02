import { Suspense } from 'react';

import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Button, PageContainer } from '@repo/ui';

import { getYes24BookExtras } from '@/shared/api/book-provider/yes24';
import { createAnonClient } from '@/shared/config/supabase/anon';
import { withSupabaseRenderDiagnostics } from '@/shared/config/supabase/renderDiagnostics';
import { createClient } from '@/shared/config/supabase/server';
import { PrivateBookRecordingGuard } from '@/shared/lib/analytics/PrivateBookRecordingGuard';

import { bookSelect, withPersonalMemo } from '@/entities/book/api/bookMemo';
import { getBookReadings } from '@/entities/book/api/getBookReadings';
import { getCatalogBookId } from '@/entities/book/api/getCatalogBookId';
import { getPublicBookRecord } from '@/entities/book/api/getPublicBookRecord';
import { getPublicBookStats } from '@/entities/book/api/getPublicBookStats';
import { toDisplayName } from '@/entities/profile/model/displayName';
import { libraryRobots } from '@/entities/profile/model/searchIndexable';
import { getBookQuotes } from '@/entities/quote';

import { ArchiveToggleButton } from '@/features/book/ui/ArchiveToggleButton';
import { DeleteBookButton } from '@/features/book/ui/DeleteBookButton';
import { ShareSheetButton } from '@/features/share';
import { toPendingBook } from '@/features/shelf-preview/model/toPendingBook';

import { getBookDetailContext } from '@/widgets/book/api/getBookDetailContext';
import {
  getFollowingBookReaders,
  getPublicReaderTotal,
} from '@/widgets/book/api/getBookReaders';
import { getPublicBookToc } from '@/widgets/book/api/getPublicBookToc';
import { BookDetailContent } from '@/widgets/book/ui/BookDetailContent';
import {
  BookQuotesSection,
  ReadTooButton,
} from '@/widgets/book/ui/BookDetailExtras';
import { BookDetailBackLink } from '@/widgets/book/ui/BookDetailLayout';
import { BookInfoActionRow } from '@/widgets/book/ui/BookInfoActionRow';
import { BookPublisherDetails } from '@/widgets/book/ui/BookPublisherDetails';
import { BookReadingList } from '@/widgets/book/ui/BookReadingList';
import { preloadDetailCover } from '@/widgets/book/ui/detailCover';
import { ReaderProfiles } from '@/widgets/book/ui/ReaderProfiles';
import { StoryLinkCard } from '@/widgets/story/ui/StoryLinkCard';

import type { Book } from '@/entities/book';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Metadata } from 'next';

const ROUTE = '/[username]/[bookId]';

/** 책 스토리 이미지는 표지 한 장이라 서재보다 빨리 나온다 — 문구도 책 한 권 기준 */
const BOOK_STORY_LOADING = {
  title: '기록 이미지를 그리고 있어요',
  wait: '표지를 펼치는 중…',
  slow: '한줄평을 옮겨 적는 중이에요. 조금만 기다려 주세요.',
};

type PageProps = {
  params: Promise<{ username: string; bookId: string }>;
};

const FollowingBookReaders = async ({
  supabase,
  isbn,
  viewerId,
  publicTotal,
}: {
  supabase: SupabaseClient;
  isbn: string;
  viewerId: string;
  publicTotal: number;
}) => {
  const items = await withSupabaseRenderDiagnostics(ROUTE, 'content', () =>
    getFollowingBookReaders(supabase, isbn, viewerId)
  );
  return (
    <ReaderProfiles
      items={items}
      total={Math.max(publicTotal, items.length)}
      isLoggedIn
    />
  );
};

const ShelfBookToc = async ({
  isbn,
  source,
  provider_item_id: providerItemId,
}: Pick<Book, 'isbn' | 'source' | 'provider_item_id'>) => {
  const savedToc = await withSupabaseRenderDiagnostics(ROUTE, 'content', () =>
    getPublicBookToc(isbn)
  );
  const toc =
    savedToc ??
    (source === 'yes24'
      ? (await getYes24BookExtras({ isbn, providerItemId })).toc
      : null);
  return <BookPublisherDetails description={null} toc={toc} />;
};

/**
 * 공유했을 때 보이는 제목·설명.
 *
 * **공개된 기록일 때만 내용을 넣는다.** 아래 본문은 소유자에게 자기 비공개 책도
 * 보여주지만(is_public 조건을 소유자에게만 빼준다), 미리보기는 링크를 받은 사람이
 * 볼 것과 같아야 한다 — 소유자가 비공개 기록 링크를 붙였을 때 한줄평이 카드로
 * 새어 나가면 그건 사용자가 의도한 공개가 아니다.
 * OG 이미지도 같은 규칙으로 같은 폴더의 opengraph-image.tsx 가 그린다.
 *
 * 없는 대상이면 여기서 notFound() 를 부른다 — 본문이 아니라. 이 세그먼트는
 * loading.tsx 를 상속해서, 본문이 도는 시점엔 이미 200 헤더가 나간 뒤다
 * (자세한 설명은 ../page.tsx 의 같은 자리에).
 */
const renderMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { username, bookId } = await params;
  const context = await getBookDetailContext(username, bookId);
  if (!context) notFound();
  const { profile, currentUser, guestBook } = context;
  const book = guestBook ?? (await getPublicBookRecord(profile.id, bookId));

  if (!book) {
    // 공개 기록이 없다고 곧장 404 로 확정하면 안 된다 — 본문은 소유자에게
    // 자기 비공개 기록을 보여주기 때문이다(아래 isOwner 분기). 그래서
    // 소유자일 때만 통과시키고, 그 밖(없는 id·남의 비공개)은 404 로 닫는다.
    // 검색 크롤러는 항상 비로그인이라 SEO 목적은 이걸로 온전히 달성된다.
    if (currentUser?.id !== profile.id) {
      notFound();
    }

    return { title: '기록을 찾을 수 없어요 | page0127.' };
  }

  const name = toDisplayName(profile);
  // 부제(' - ' 뒤)는 뗀다 — 브런치북처럼 부제가 긴 책은 제목만 세 줄이 됐다
  const bookTitle = book.title.split(' - ')[0];
  const title = `${bookTitle} — ${name}님의 기록 | page0127.`;
  const readLine = `${name}님이 읽은 ${bookTitle}${book.author ? ` (${book.author})` : ''}`;
  // 검색 결과에는 사용자가 쓴 문장이 이 기록의 가장 좋은 요약이다
  const description = book.one_line_review?.trim() || readLine;
  // 카톡 미리보기에서는 한줄평이 이미지에 크게 실리므로(opengraph-image.tsx),
  // 아래 설명까지 같은 문장을 반복하지 않는다
  const shareDescription = readLine;

  return {
    title,
    description,
    alternates: {
      canonical: `/${encodeURIComponent(username)}/${encodeURIComponent(bookId)}`,
      languages: {
        'ko-KR': `/${encodeURIComponent(username)}/${encodeURIComponent(bookId)}`,
      },
    },
    openGraph: { title, description: shareDescription, type: 'article' },
    twitter: {
      card: 'summary_large_image',
      title,
      description: shareDescription,
    },
    // 서재 주인이 검색 노출을 끄면 책 기록 페이지도 함께 noindex
    ...libraryRobots(profile),
  };
};

/**
 * 책 상세 페이지 (Server Component)
 *
 * 본인이 보면 소유자 모드(수정·삭제·보관), 남이 보면 방문자 모드(읽기 전용).
 * - 소유자: is_public 여부와 무관하게 자기 책 전부 조회
 * - 방문자: is_public=true인 책만 조회 가능 (아니면 404)
 */
const renderBookDetailPage = async ({ params }: PageProps) => {
  const { username, bookId } = await params;

  const [supabase, context] = await Promise.all([
    createClient(),
    getBookDetailContext(username, bookId),
  ]);
  if (!context) notFound();
  const { profile, currentUser, guestBook } = context;

  const isOwner = currentUser?.id === profile.id;
  const recordOwnerName = toDisplayName(profile);

  let book: Book;
  if (guestBook) {
    book = guestBook;
  } else {
    let bookQuery = supabase
      .from('books')
      // 메모는 주인일 때만 붙인다 — 비로그인 방문자가 메모까지 조회하면 404 가 된다
      .select(bookSelect(isOwner))
      .eq('id', bookId)
      .eq('user_id', profile.id);

    if (!isOwner) {
      bookQuery = bookQuery.eq('is_public', true);
    }

    const { data: row } = await bookQuery.maybeSingle();

    if (!row) {
      notFound();
    }

    book = withPersonalMemo(row);
  }
  preloadDetailCover(book);

  // 책장은 회독을 한 권으로 합쳐 최신 회독만 링크한다 → 옛 회독으로 가는 길을
  // 여기서 되돌려 준다. 방문자에게는 공개된 회독만 보인다.
  // 내가 모은 문장은 나만 본다(HJ, 2026-11-09) — 방문자면 아예 조회하지 않는다.
  // 회독과 무관하게 내 계정 + ISBN 으로 모으므로 회독 목록과 함께 읽는다.
  // 공용 책 정보(global_books)는 ISBN 으로 찾는다 — 책 이야기 카드·"이 책 정보 보기"(2026-12-09 HJ D안)
  const anon = createAnonClient();
  const [readings, quotes, catalogId, bookStats, readerTotal] =
    await Promise.all([
      getBookReadings(profile.id, book.isbn, isOwner),
      isOwner ? getBookQuotes(supabase, profile.id, book.isbn) : null,
      getCatalogBookId(book.isbn),
      getPublicBookStats(anon, book.isbn),
      getPublicReaderTotal(anon, book.isbn),
    ]);

  const readCount =
    readings.find((reading) => reading.id === book.id)?.reading_number ?? 1;

  const legacyRecordAction = !isOwner && !catalogId && (
    <ReadTooButton book={toPendingBook(book)} isLoggedIn={!!currentUser} />
  );

  return (
    <PageContainer>
      {isOwner && <PrivateBookRecordingGuard />}
      <div className='mb-6'>
        <BookDetailBackLink href={`/${encodeURIComponent(username)}`}>
          {isOwner ? '내 서재' : `${recordOwnerName}님의 서재`}
        </BookDetailBackLink>
      </div>

      <BookDetailContent
        book={book}
        recordOwnerName={recordOwnerName}
        isOwner={isOwner}
        readCount={readCount}
        tocFallback={
          book.isbn &&
          !book.toc?.trim() && (
            <Suspense fallback={null}>
              <ShelfBookToc
                isbn={book.isbn}
                source={book.source}
                provider_item_id={book.provider_item_id}
              />
            </Suspense>
          )
        }
        bookActions={
          !isOwner &&
          (book.isbn ? (
            <BookInfoActionRow
              book={book}
              catalogId={catalogId}
              recordAction={legacyRecordAction || undefined}
              showPurchase={!!catalogId || book.source === 'yes24'}
              membershipOnly
            />
          ) : (
            legacyRecordAction
          ))
        }
        publicStats={bookStats.error ? null : bookStats}
        followingReadersSlot={
          currentUser && book.isbn ? (
            <Suspense fallback={null}>
              <FollowingBookReaders
                supabase={supabase}
                isbn={book.isbn}
                viewerId={currentUser.id}
                publicTotal={readerTotal ?? bookStats.completedCount}
              />
            </Suspense>
          ) : (
            <ReaderProfiles
              items={[]}
              total={readerTotal ?? bookStats.completedCount}
              isLoggedIn={!!currentUser}
            />
          )
        }
        quotesSlot={
          quotes && (
            <BookQuotesSection
              isbn={book.isbn}
              quotes={quotes}
              username={username}
              bookId={book.id}
            />
          )
        }
        bookInfoHref={catalogId ? `/books/info/${catalogId}` : undefined}
        recordActions={
          <div className='flex flex-wrap gap-2 max-sm:[&>[data-slot=button]]:h-11 sm:[&>[data-slot=button]]:h-9'>
            {/* 공개된 기록의 한줄평 이미지와 원본 링크를 공유한다. */}
            {book.is_public && (
              <ShareSheetButton
                location='book'
                path={`/${username}/${book.id}`}
                imagePath={`/${username}/${book.id}/story-image`}
                fileName={`page0127-${username}-book.png`}
                title={book.title}
                sheetTitle='기록 공유하기'
                triggerLabel='기록 공유'
                loadingMessages={BOOK_STORY_LOADING}
              />
            )}

            {isOwner && (
              <>
                <ArchiveToggleButton
                  bookId={book.id}
                  isPublic={book.is_public}
                />
                <Button asChild>
                  <Link href={`/${username}/${book.id}/edit`}>기록 수정</Link>
                </Button>
                <DeleteBookButton
                  bookId={book.id}
                  redirectTo={`/${username}`}
                />
              </>
            )}
          </div>
        }
      >
        <BookReadingList
          readings={readings}
          currentBookId={book.id}
          username={username}
        />

        {catalogId && <StoryLinkCard bookId={catalogId} />}
      </BookDetailContent>
    </PageContainer>
  );
};

export function generateMetadata(props: PageProps): Promise<Metadata> {
  return withSupabaseRenderDiagnostics(ROUTE, 'metadata', () =>
    renderMetadata(props)
  );
}

export default function BookDetailPage(props: PageProps) {
  return withSupabaseRenderDiagnostics(ROUTE, 'page', () =>
    renderBookDetailPage(props)
  );
}
