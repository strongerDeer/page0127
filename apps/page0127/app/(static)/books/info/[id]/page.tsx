import { cache, Suspense } from 'react';

import { notFound } from 'next/navigation';

import { PageContainer } from '@repo/ui';

import { getYes24BookExtras } from '@/shared/api/book-provider/yes24';
import { createAnonClient } from '@/shared/config/supabase/anon';
import { coverPageRobots } from '@/shared/lib/seo/coverImageRobots';
import { JsonLd } from '@/shared/lib/seo/JsonLd';
import { buildBookJsonLd } from '@/shared/lib/seo/structuredData';

import { catalogVisibilityFilter } from '@/entities/book/api/catalogVisibility';
import { getPublicBookStats } from '@/entities/book/api/getPublicBookStats';
import {
  type BookFactRow,
  type BookFacts,
  formatBookCategory,
  summarizeBookFacts,
} from '@/entities/book/model/bookFacts';
import {
  buildBookMetaDescription,
  isBookIndexable,
} from '@/entities/book/model/bookIndexing';
import {
  bookMetaTitle,
  stripSubtitle,
} from '@/entities/book/model/bookMetaTitle';
import {
  pickPublicReviews,
  type PublicReview,
  type PublicReviewRow,
} from '@/entities/book/model/publicReviews';
import { getLatestStoryForBook } from '@/entities/story/server';

import { getPublicReaderTotal } from '@/widgets/book/api/getBookReaders';
import { getPublicBookToc } from '@/widgets/book/api/getPublicBookToc';
import { BookInfoComments } from '@/widgets/book/ui/BookConversations';
import { BookDetailLayout } from '@/widgets/book/ui/BookDetailLayout';
import { BookEditorNote } from '@/widgets/book/ui/BookEditorNote';
import { BookInfoActionRow } from '@/widgets/book/ui/BookInfoActionRow';
import {
  AllBooksBackLink,
  BookInfoBackLink,
  BookInfoOwnerCard,
} from '@/widgets/book/ui/BookInfoOwnerCard';
import {
  BookInfoGuestCta,
  BookInfoMyMemo,
  BookInfoReaders,
} from '@/widgets/book/ui/BookInfoPersonal';
import { BookInfoRecordPreview } from '@/widgets/book/ui/BookInfoRecordPreview';
import { BookPublisherDetails } from '@/widgets/book/ui/BookPublisherDetails';
import {
  BookRatingSummary,
  BookReaderReviews,
  Yes24RatingLine,
} from '@/widgets/book/ui/BookReaderReviews';
import { preloadDetailCover } from '@/widgets/book/ui/detailCover';
import { StoryLinkCard } from '@/widgets/story/ui/StoryLinkCard';

import {
  buildCommentTree,
  type CommentNode,
  type CommentRow,
  type ProfileRow,
} from '../../../../api/_helpers/bookComments';

import type { GlobalBook } from '@/entities/book';
import type { Metadata } from 'next';
import type { ComponentProps } from 'react';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

type PageProps = {
  params: Promise<{ id: string }>;
};

/**
 * 이 페이지는 CDN 에 미리 만들어 둔다(ISR) — 2026-11-11 Vercel CPU 한도 초과 대응.
 *
 * 그래서 서버에서 로그인(쿠키)을 읽지 않는다. 쿠키를 읽는 순간 Next 가 "사람마다 다른 페이지"로
 * 보고 매 요청 렌더링으로 돌아간다. 공용 데이터는 쿠키 없는 createAnonClient 로 읽고,
 * 사람마다 다른 부분(담기 버튼·나의 기록·이어진 리더 얼굴·비로그인 안내)은 BookInfoPersonal 이
 * 브라우저에서 채운다.
 *
 * - revalidate 1시간: 그 뒤 첫 방문 때 뒤에서 새로 만든다(그 사이엔 지난 판을 준다)
 * - 책 기록이 바뀌면 revalidateBookInfoPages() 가 바로 버린다 → 완독 수·별점은 곧바로 반영
 * - generateStaticParams 가 빈 배열: 빌드 때 미리 만들지 않고, 처음 열릴 때 만들어 캐시한다
 */
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

/** generateMetadata 와 page 가 같은 책을 두 번 읽지 않게 요청 안에서 묶는다 */
const getGlobalBook = cache(async (id: string): Promise<GlobalBook | null> => {
  const supabase = createAnonClient();
  const { data, error } = await supabase
    .from('global_books')
    .select('*')
    .eq('id', id)
    .eq('review_status', 'approved')
    // 직접 등록 책은 공용 페이지에 없다(404) — 누가 보는지 모르는 캐시 페이지라
    // "등록한 사람에게만" 규칙을 지킬 수 없다. 등록자는 목록에서 내 서재의 그 책으로 간다
    // (/books/mine/[id], HJ M1 결정 2026-11-11)
    .or(catalogVisibilityFilter(null))
    .single();

  if (error) return null;
  return data;
});

/**
 * 책 정보 페이지는 로그인 없이 열려 있다 — 이 서비스의 SEO 자산 1순위다.
 * 검색으로 유입된 사람이 "이 책을 읽은 사람들"을 보고 서비스를 알게 된다.
 *
 * 그래서 없는 책은 여기서 notFound() 로 닫는다. 이 세그먼트에는 loading.tsx 가
 * 있어 본문이 도는 시점엔 이미 200 헤더가 나간 뒤이고, 그러면 없는 페이지가
 * 정상 페이지로 색인된다(soft 404). SEO 자산 1순위인 경로에서 이건 특히 나쁘다.
 */
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const book = await getGlobalBook(id);

  if (!book) notFound();

  // 부제·옮긴이까지 넣으면 100자가 넘어 검색 결과에서 잘린다 — 책 이름과 첫 저자만
  const title = bookMetaTitle(book);

  // 아래 세 조회는 본문(page)도 똑같이 부른다 — cache()·unstable_cache 로 한 번만 돈다
  const [stats, readerTotal, story, commentCount, reviews] = await Promise.all([
    getBookStats(book.isbn),
    getReaderTotal(book.isbn),
    getLatestStoryForBook(book.id),
    getBookComments(book.id).then((result) => result?.count ?? null),
    getPublicReviews(book.isbn),
  ]);
  const readerCount = readerTotal ?? 0;

  // 출판사 소개 글 대신 page0127 만의 정보(리더 수·평균 별점)로 — model/bookIndexing.ts
  const description = buildBookMetaDescription({
    title: stripSubtitle(book.title),
    author: book.author,
    readerCount,
    avgRating: stats.avgRating,
    ratingCount: stats.ratingCount,
    // 조회 실패(null)면 지금까지 문구를 그대로 둔다
    hasReviews: reviews === null || reviews.length > 0,
  });

  // 리더 2명 이상, 또는 "이 책에 남긴 말" 댓글·블로그 책 이야기가 있는 책만 검색 결과에 올린다
  // (sitemap 과 같은 기준). 조회가 깨졌으면(null) 판단을 미루고 색인을 막지 않는다 —
  // 일시 장애로 noindex 가 ISR 캐시에 1시간 굳으면 안 된다
  const indexable =
    readerTotal === null ||
    commentCount === null ||
    isBookIndexable({
      readerCount,
      hasStory: Boolean(story) || commentCount > 0,
    });

  return {
    title,
    description,
    alternates: {
      canonical: `/books/info/${encodeURIComponent(id)}`,
      languages: { 'ko-KR': `/books/info/${encodeURIComponent(id)}` },
    },
    openGraph: {
      title,
      description,
      type: 'book',
      // images 는 두지 않는다 — 같은 폴더의 opengraph-image.tsx 가 1.91:1 카드를 만든다.
      // 표지 원본(세로)을 넘기면 카톡에서 위아래가 잘렸다.
    },
    // 루트 레이아웃의 twitter 제목(홈 문구)이 물려 오지 않게 이 책의 제목을 적는다
    twitter: { card: 'summary_large_image', title, description },
    // noindex, follow: 검색 결과엔 안 올리되 안의 링크(서재·다른 책)는 따라가게 둔다.
    // 색인 여부와 상관없이 표지(우리 소유 아님)는 이미지 검색에 올리지 않는다(noimageindex).
    robots: coverPageRobots({ index: indexable }),
  };
}

/**
 * generateMetadata 와 page 가 같은 통계를 두 번 읽지 않게 요청 안에서 묶는다.
 * 완독 수·별점은 사람 단위(회독은 1명) — 기준은 getPublicBookStats 한 곳(공유 카드와 같음).
 */
const getBookStats = cache(async (isbn: string) => {
  const { error, ...stats } = await getPublicBookStats(
    createAnonClient(),
    isbn
  );

  // 에러를 버리면 스키마가 어긋났을 때 "0명이 완독"이 조용히 렌더된다
  if (error) {
    console.warn(`[books/info] 통계 조회 실패 (isbn=${isbn}): ${error}`);
  }
  return stats;
});

/** 화면에 그리는 한 줄평 최대 수 — 나머지는 숫자로만(페이지가 한없이 길어지지 않게) */
const MAX_PUBLIC_REVIEWS = 30;

/**
 * 공개 한 줄평 — C안 A "읽은 사람의 한 줄"(HJ 2026-12-04). 서버(ISR)에서 그려 검색엔진도 읽는다.
 *
 * 한 줄평은 공개 책이면 이미 /{username}/{bookId} 에서 누구나 본다(RLS: is_public = true).
 * 여기선 이름·얼굴 없이 글·별점·완독 해만 — 낯선 리더는 얼굴을 보이지 않는다는 규칙 그대로.
 * 서재 검색 노출을 끈(search_indexable=false) 리더 것도 넣는다(HJ 결정 2026-12-04: 이름이 없으니).
 *
 * 0개면 B 미리보기 카드, 1개 이상이면 이 섹션(단계형). 메타 설명 문구도 이걸로 고른다.
 * 실패하면 null — 화면은 두 섹션 다 띄우지 않는다(있는 한 줄평을 "없다"고 덮지 않게).
 */
const getPublicReviews = cache(
  async (isbn: string): Promise<PublicReview[] | null> => {
    const { data, error } = await createAnonClient()
      .from('books')
      .select('user_id, one_line_review, rating, status, completed_date')
      .eq('isbn', isbn)
      .eq('is_public', true)
      .in('status', ['reading', 'completed'])
      .order('updated_at', { ascending: false })
      .limit(200);
    if (error) {
      console.warn(`[books/info] 한 줄평 조회 실패: ${error.message}`);
      return null;
    }
    return pickPublicReviews((data ?? []) as PublicReviewRow[]);
  }
);

const EMPTY_FACTS: BookFacts = {
  pageCount: null,
  lifeBookCount: 0,
  typicalDays: null,
};

/**
 * 쪽수·인생책 수·보통 걸린 기간 — 공개 기록에서 사람 단위로 (HJ 2026-12-04, model/bookFacts.ts).
 * 쪽수는 서점 쪽수(global_books.page_count)가 없는 책의 대신 값이다 — 리더 기록마다 서점 정보로 채워져 있다.
 * 실패해도 페이지는 그린다 — 이 줄만 빠진다.
 */
const getBookFacts = cache(async (isbn: string): Promise<BookFacts> => {
  const { data, error } = await createAnonClient()
    .from('books')
    .select(
      'user_id, status, page_count, is_life_book, start_date, completed_date'
    )
    .eq('isbn', isbn)
    .eq('is_public', true)
    .order('updated_at', { ascending: false })
    .limit(200);
  if (error) {
    console.warn(`[books/info] 책 정보(쪽수 등) 조회 실패: ${error.message}`);
    return EMPTY_FACTS;
  }
  return summarizeBookFacts((data ?? []) as BookFactRow[]);
});

/**
 * "이 책에 남긴 말" 첫 목록 — 서버(ISR)에서 그려 검색엔진도 읽게 한다(HJ 2026-12-04).
 * 전에는 브라우저가 받아서 크롤러엔 "댓글을 불러오는 중"만 보였다.
 *
 * GET /api/global-books/[id]/comments 와 같은 모양(buildCommentTree)으로 만든다 —
 * 브라우저의 React Query 캐시에 그대로 심기 때문에 모양이 다르면 화면이 깨진다.
 * 익명 클라이언트라 RLS 가 가려진 댓글(is_hidden)을 이미 뺀다.
 *
 * 메타데이터의 색인 판단(댓글 수)도 이 결과를 같이 쓴다 — cache() 로 요청당 한 번.
 * 실패하면 null: 화면은 지금처럼 브라우저가 받고, 색인 판단은 미룬다.
 */
const getBookComments = cache(
  async (
    globalBookId: string
  ): Promise<{ comments: CommentNode[]; count: number } | null> => {
    const supabase = createAnonClient();
    const { data, error } = await supabase
      .from('book_comments')
      .select('id, user_id, parent_comment_id, content, created_at, updated_at')
      .eq('global_book_id', globalBookId);
    if (error) {
      console.warn(`[books/info] 이야기 조회 실패: ${error.message}`);
      return null;
    }

    const rows = (data ?? []) as CommentRow[];
    const userIds = [
      ...new Set(rows.map((r) => r.user_id).filter((v): v is string => !!v)),
    ];
    let profiles: ProfileRow[] = [];
    if (userIds.length > 0) {
      const { data: profileRows, error: profileError } = await supabase
        .from('profiles')
        .select('id, nickname, username, photo_url')
        .in('id', userIds);
      // 프로필이 깨지면 이름 없이 그리는 것보다 브라우저에 맡기는 게 낫다
      if (profileError) {
        console.warn(
          `[books/info] 이야기 프로필 조회 실패: ${profileError.message}`
        );
        return null;
      }
      profiles = (profileRows ?? []) as ProfileRow[];
    }

    return { comments: buildCommentTree(rows, profiles), count: rows.length };
  }
);

/** 리더 수 — 메타데이터(색인 판단·설명)와 본문이 함께 쓴다 */
const getReaderTotal = cache((isbn: string) =>
  getPublicReaderTotal(createAnonClient(), isbn)
);

type Yes24Extras = ReturnType<typeof getYes24BookExtras>;
type ReviewProps = ComponentProps<typeof BookReaderReviews>;

const CatalogYes24Rating = async ({
  extras,
  reviewProps,
  inline,
}: {
  extras: Yes24Extras;
  reviewProps: ReviewProps;
  inline: boolean;
}) => {
  const { rating } = await extras;
  if (!rating) return null;

  if (!inline) {
    return <BookReaderReviews {...reviewProps} yes24Rating={rating} />;
  }

  const { ratingCount, completedCount, lifeBookCount } =
    reviewProps.ratingStats;
  return ratingCount + completedCount + lifeBookCount > 0 ? (
    <Yes24RatingLine rating={rating} separated />
  ) : (
    <BookRatingSummary {...reviewProps.ratingStats} yes24Rating={rating} />
  );
};

const CatalogBookToc = async ({
  savedToc,
  extras,
}: {
  savedToc: Promise<string | null>;
  extras: Yes24Extras;
}) => {
  const toc = (await savedToc) ?? (await extras).toc;
  return <BookPublisherDetails description={null} toc={toc} />;
};

export default async function GlobalBookDetailPage({ params }: PageProps) {
  const { id } = await params;
  const book = await getGlobalBook(id);

  if (!book) notFound();

  preloadDetailCover(book);

  // 서점 응답이 늦어도 제목·표지·공개 평점은 먼저 그린다. 평점과 목차는 같은 요청을 공유한다.
  const yes24 = getYes24BookExtras({
    isbn: book.isbn,
    providerItemId: book.source === 'yes24' ? book.provider_item_id : null,
  });
  const savedToc = getPublicBookToc(book.isbn);
  const [stats, readerTotal, reviews, commentResult, facts] = await Promise.all(
    [
      getBookStats(book.isbn),
      getReaderTotal(book.isbn),
      getPublicReviews(book.isbn),
      getBookComments(book.id),
      getBookFacts(book.isbn),
    ]
  );
  const reviewProps: ReviewProps = {
    book,
    reviews: reviews?.slice(0, MAX_PUBLIC_REVIEWS) ?? [],
    totalCount: reviews?.length ?? 0,
    ratingStats: {
      ...stats,
      lifeBookCount: facts.lifeBookCount,
      typicalDays: facts.typicalDays,
    },
  };
  const hasPublicReviews =
    stats.completedCount > 0 ||
    facts.lifeBookCount > 0 ||
    reviewProps.totalCount > 0;
  const externalRating = (
    <Suspense fallback={null}>
      <CatalogYes24Rating
        extras={yes24}
        reviewProps={reviewProps}
        inline={hasPublicReviews}
      />
    </Suspense>
  );
  const category = formatBookCategory(book.category);
  // 쪽수 — 서점 쪽수(global_books)가 먼저, 없을 때만 리더 기록의 최빈값(HJ A안 2026-12-04).
  // 공식 정보가 더 믿을 만하고, 아무도 기록하지 않은 책에도 보이게 한다.
  const pageCount = book.page_count ?? facts.pageCount;
  // C안 단계: 공개 한 줄평이 있으면 A "읽은 사람의 한 줄", 아직 없으면 B 미리보기 카드(비로그인만)
  const showRecordPreview = reviews?.length === 0;
  // 어떤 책(ISBN)에 관한 페이지인지 검색엔진·AI 에 타입으로 알린다 — 설명은 structuredData.ts
  const bookJsonLd = buildBookJsonLd({
    title: stripSubtitle(book.title),
    author: book.author,
    isbn: book.isbn,
    publisher: book.publisher,
    pubDate: book.pub_date,
    image: book.cover_image,
    numberOfPages: pageCount,
    genre: category,
    url: `${siteUrl}/books/info/${encodeURIComponent(id)}`,
  });

  return (
    <PageContainer>
      <JsonLd data={bookJsonLd} />
      <div className='mb-6'>
        {/* 서재에서 책을 눌러 왔으면(?from=) "← OO님의 서재로" — ?from 은 브라우저에서만 읽는다(ISR 캐시 유지) */}
        <Suspense fallback={<AllBooksBackLink />}>
          <BookInfoBackLink isbn={book.isbn} />
        </Suspense>
      </div>

      <BookDetailLayout
        book={book}
        pageCount={pageCount}
        readers={
          readerTotal !== null && (
            <BookInfoReaders isbn={book.isbn} publicTotal={readerTotal} />
          )
        }
      >
        <BookInfoActionRow book={book} />

        {/* 남의 서재에서 책을 눌러 왔을 때만 — 그 사람의 기록(공식 서재는 메모·문장까지). 2026-12-09 HJ D안 */}
        <Suspense fallback={null}>
          <BookInfoOwnerCard isbn={book.isbn} />
        </Suspense>

        {/* 책 이야기(독후감·인물관계도)가 있는 책만 — 여기에만 있는 정보라 별점 줄 바로 아래(HJ ①안 2026-12-04).
              공개 글 목록 캐시 한 벌을 나눠 본다 */}
        <StoryLinkCard bookId={book.id} />

        {/* 운영자가 쓴 짧은 소개 — 리더 기록과 섞이지 않게 라벨을 달고 따로 둔다 */}
        <BookEditorNote
          note={book.editor_note}
          updatedAt={book.editor_note_updated_at}
        />

        {/* 비로그인 + 한 줄평 없는 책 — 가입하면 뭘 할 수 있는지 첫 화면에서 (브라우저에서 판단) */}
        {showRecordPreview && <BookInfoRecordPreview book={book} show />}

        {hasPublicReviews ? (
          <BookReaderReviews
            {...reviewProps}
            yes24RatingSlot={externalRating}
          />
        ) : (
          externalRating
        )}

        {/* 나의 기록 (로그인 + 서재에 있을 때만 — 브라우저에서) */}
        <BookInfoMyMemo isbn={book.isbn} />

        <BookPublisherDetails description={book.description} toc={null} />
        <Suspense fallback={null}>
          <CatalogBookToc savedToc={savedToc} extras={yes24} />
        </Suspense>

        <BookInfoComments
          globalBookId={book.id}
          initialComments={commentResult?.comments}
        />

        {/* 비로그인 방문자 큰 안내 상자 — 한 줄평 칸("나도 한 줄 남기기")이나 미리보기 카드
              ("이 책 꽂고 시작하기")가 같은 일을 하므로, 둘 다 못 그린 경우(한 줄평 조회 실패)에만.
              가입 버튼이 세 개씩 겹쳐 산만했다(HJ B안 2026-12-04) */}
        {reviews === null && <BookInfoGuestCta id={book.id} />}
      </BookDetailLayout>
    </PageContainer>
  );
}
