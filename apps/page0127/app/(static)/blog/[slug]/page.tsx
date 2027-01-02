import { cache } from 'react';

import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import { notFound } from 'next/navigation';

import { PageContainer } from '@repo/ui';

import { withSupabaseRenderDiagnostics } from '@/shared/config/supabase/renderDiagnostics';
import { DB_TIMEOUT_MARKER } from '@/shared/config/supabase/timeout';
import { OG_SIZE } from '@/shared/lib/og/theme';
import { JsonLd } from '@/shared/lib/seo/JsonLd';
import { buildStoryArticleJsonLd } from '@/shared/lib/seo/structuredData';

import { toYes24PurchaseHref } from '@/entities/book/model/bookSource';
import {
  absoluteImageUrl,
  isBookReview,
  mapThumb,
  storyPath,
  storyShareImagePath,
} from '@/entities/story';
import { getRankingBooks } from '@/entities/story/api/getRankingBooks';
import { getRankingIsbns } from '@/entities/story/model/chartBlock';
import {
  getPublishedStories,
  getPublishedStory,
} from '@/entities/story/server';
import { readReadingTrendsDraft } from '@/entities/story/ui/readingTrends2026/readingTrendsDraft';
import { StoryView } from '@/entities/story/ui/StoryView';

import { MyRecordBlock } from '@/features/story-my-record';
import { getStoryPoll } from '@/features/story-poll/model';
import { StoryReactions } from '@/features/story-reactions';

import {
  getLinkCards,
  getOfficialShelfBookHref,
  getStoryBook,
  MoreStories,
  OfficialShelfLine,
  StoryArticle,
  StoryBookCard,
} from '@/widgets/story';

import { ReadingStatsRecordLink } from './ReadingStatsRecordLink';

import type { Metadata } from 'next';

type PageProps = {
  params: Promise<{ slug: string }>;
};

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/**
 * 책 이야기 한 편 (/blog/[slug]) — "책 관련 이야기 블로그"(HJ 2026-11-24)
 *
 * 글 종류와 본문 첫 제목 설정
 * - 연결된 책이 있으면 책 카드를 표시한다.
 * - 본문 첫 제목은 글별 설정을 따르고, 따로 지정하지 않으면 책 후기에만 기본 제목을 붙인다.
 * - 자동 제목이 있으면 원고 소제목은 h3, 없으면 h2로 표시한다.
 * 본문 속 "내 기록" 블록만 브라우저에서 채운다(MyRecordBlock) — 페이지는 계속 정적이다.
 *
 * 글은 어드민(/admin/stories)에서 쓰고 stories 테이블에 저장한다(HJ 2026-11-23 C안).
 * 정적 페이지(ISR)로 캐시해 두고, 저장할 때만 다시 만든다(on-demand revalidation).
 * - generateStaticParams: 빌드에서 공개 본문을 확인한 글만 미리 만든다
 * - dynamicParams(기본 true): 빌드 중 지연된 글과 새로 공개된 글은 첫 방문 때 만들어 캐시한다
 * - revalidate 하루: 위 책 카드의 표지·출판사(DB)를 가끔 새로 읽는다
 * 없는 주소는 notFound() — 공개 전 초안 주소도 404 다(RLS 가 공개 글만 준다).
 */
export const revalidate = 86400;

// 목록은 최대 500편이다. 장애가 이어져도 모든 글의 5초+3초를 순서대로
// 기다리지 않는다. 이미 시작한 조회의 제한과 재시도는 그대로 둔다.
const BUILD_CONCURRENCY = 4;
const BUILD_START_WINDOW_MS = 30_000;

export async function generateStaticParams() {
  const stories = await getPublishedStories();
  const params = stories.map(({ slug }) => ({ slug }));
  // 개발 서버에서는 방문할 때마다 전체 본문을 조회하지 않는다.
  if (process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) return params;

  // 페이지를 내보내기 전에 기존 태그 캐시에 본문을 준비한다. 시간 초과는
  // 캐시 밖에서 처리해 실패한 글만 첫 방문 시 다시 읽게 한다.
  const deadline = performance.now() + BUILD_START_WINDOW_MS;
  const pending = params.values();
  let deferred = 0;
  const ready = new Set<string>();
  const prepare = async () => {
    for (const { slug } of pending) {
      if (performance.now() >= deadline) {
        deferred++;
        continue;
      }
      try {
        const story = await withSupabaseRenderDiagnostics(
          '/blog/[slug]',
          'build',
          () => getPublishedStory(slug)
        );
        if (story) ready.add(slug);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes(DB_TIMEOUT_MARKER)
        ) {
          continue;
        }
        throw error;
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(BUILD_CONCURRENCY, params.length) }, prepare)
  );
  if (deferred) {
    console.warn(`[blog] 빌드 중 미조회 ${deferred}편은 첫 방문에 생성합니다.`);
  }
  return params.filter(({ slug }) => ready.has(slug));
}

// 같은 렌더의 본문과 메타데이터가 공개 여부와 조회 결과를 공유한다.
// 요청이 끝나면 실패도 버린다. 장기 캐시는 기존 공개 글 조회가 담당한다.
const readStory = cache(getPublishedStory);
const loadStory = (slug: string, phase: 'metadata' | 'page') =>
  withSupabaseRenderDiagnostics('/blog/[slug]', phase, () => readStory(slug));

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  let story;
  try {
    story = await loadStory(slug, 'metadata');
  } catch (error) {
    if (error instanceof Error && error.message.includes(DB_TIMEOUT_MARKER)) {
      return { title: '책 이야기 | page0127.' };
    }
    throw error;
  }
  if (!story) notFound();

  const path = storyPath(story.slug);
  const title = `${story.title} | page0127.`;
  // 공유 이미지는 share-image/route.tsx 가 그린다(대표 이미지·책 표지·첫 차트 숫자). 주소에 수정 시각을 붙여
  // 글을 저장하면 카톡·CDN 이 새 그림을 받게 한다
  const image = {
    url: storyShareImagePath(story.slug, story.updatedAt),
    width: OG_SIZE.width,
    height: OG_SIZE.height,
    alt: `${story.title} | page0127.`,
  };

  return {
    title,
    description: story.description,
    alternates: { canonical: path, languages: { 'ko-KR': path } },
    openGraph: {
      title,
      description: story.description,
      type: 'article',
      publishedTime: story.publishedAt,
      modifiedTime: story.updatedAt ?? story.publishedAt,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: story.description,
      images: [image],
    },
  };
}

export default async function StoryPage({ params }: PageProps) {
  const { slug } = await params;
  // 실패는 error.tsx로 전달한다. 안내 화면이나 404를 하루 동안 캐시하지 않는다.
  const story = await loadStory(slug, 'page');
  if (!story) notFound();

  const { bookId, coverImage } = story;
  const poll = getStoryPoll(slug, story.poll);
  const book = bookId ? await getStoryBook(bookId) : null;
  // 본문 [[링크카드 /경로]] 표시의 제목·썸네일(표시가 없으면 빈 객체)
  const [linkCards, rankingBooks] = await Promise.all([
    getLinkCards(story.body),
    getRankingBooks(getRankingIsbns(story.body)).catch((error: unknown) => {
      console.warn('[story] 순위 표지 조회 실패', error);
      return [];
    }),
  ]);
  // 글 끝 "이 책은 공식 서재에" — 그 책이 /page0127 에 공개로 꽂혀 있을 때만(2026-12-05 HJ C안)
  const officialShelfHref = await getOfficialShelfBookHref(book?.isbn);
  const purchaseLink = book
    ? toYes24PurchaseHref({
        source: book.source,
        isbn: book.isbn,
        providerItemId: book.provider_item_id,
        title: book.title,
      })
    : null;
  // 책 후기 여부는 첫 제목의 기본값을 정할 때 사용한다.
  const isReview = isBookReview(story);
  // 대표 이미지가 글을 가장 잘 나타낸다 — 없으면 관계도(전체 그림, 없으면 첫 카드)
  const articleImage = coverImage ?? mapThumb(story);
  const jsonLd = buildStoryArticleJsonLd({
    title: story.title,
    description: story.description,
    url: `${siteUrl}${storyPath(story.slug)}`,
    image: articleImage
      ? absoluteImageUrl(articleImage.src, siteUrl)
      : undefined,
    datePublished: story.publishedAt,
    dateModified: story.updatedAt,
    siteName: 'page0127.',
    siteUrl,
    book: bookId
      ? {
          title: story.bookTitle,
          author: story.author,
          url: `${siteUrl}/books/info/${bookId}`,
        }
      : null,
  });

  return (
    <PageContainer
      className={
        readReadingTrendsDraft(story.slug, story.body) ? 'px-0!' : undefined
      }
    >
      <JsonLd data={jsonLd} />
      <StoryView id={story.id} slug={story.slug} />
      <StoryArticle
        story={story}
        poll={poll}
        isReview={isReview}
        linkCards={linkCards}
        rankingBooks={rankingBooks}
        renderMyRecord={() => <MyRecordBlock />}
        afterParagraph={
          slug === 'korea-reading-stats-2025'
            ? {
                endsWith: '다음에 읽을 한 권을 골라 보세요.',
                content: <ReadingStatsRecordLink />,
              }
            : undefined
        }
        beforeBody={
          bookId && (
            <StoryBookCard
              purchaseLink={purchaseLink}
              bookId={bookId}
              bookTitle={story.bookTitle}
              author={story.author}
              rating={story.rating}
              book={book}
            />
          )
        }
        afterBody={
          <>
            {officialShelfHref && (
              <OfficialShelfLine
                href={officialShelfHref}
                bookTitle={story.bookTitle}
                author={story.author}
                book={book}
              />
            )}

            {bookId && (
              <StoryBookCard
                variant='end'
                storySlug={poll?.slug}
                purchaseLink={purchaseLink}
                bookId={bookId}
                bookTitle={story.bookTitle}
                author={story.author}
                rating={story.rating}
                book={book}
              />
            )}

            {/* 좋아요·댓글 — 로그인에 따라 달라지므로 브라우저가 따로 받는다(ISR 유지) */}
            <StoryReactions storyId={story.id} />

            <MoreStories currentId={story.id} />
          </>
        }
      />
    </PageContainer>
  );
}
