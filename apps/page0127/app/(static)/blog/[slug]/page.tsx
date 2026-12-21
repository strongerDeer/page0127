import { notFound } from 'next/navigation';

import { PageContainer } from '@repo/ui';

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
import {
  getPublishedStories,
  getPublishedStory,
} from '@/entities/story/server';
import { StoryView } from '@/entities/story/ui/StoryView';

import { MyRecordBlock } from '@/features/story-my-record';
import { getStoryPoll } from '@/features/story-poll/model';
import { StoryPoll } from '@/features/story-poll/ui/StoryPoll';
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
import { withStoryPoll } from './withStoryPoll';

import type { Metadata } from 'next';

type PageProps = {
  params: Promise<{ slug: string }>;
};

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/**
 * 책 이야기 한 편 (/blog/[slug]) — "책 관련 이야기 블로그"(HJ 2026-11-24)
 *
 * 두 가지 글:
 * 글 종류(stories.kind, HJ 2026-12-07)에 따라:
 * - 책 후기: 책 카드 + "독후감" 제목 + 인물관계도 + 등장인물 (전과 같다)
 * - 독서 정보·만든 이야기, 책 없음(독서 통계 등): 책 카드·별점·"독후감" 제목 없이 본문(차트 블록 포함)만
 * - 독서 정보·만든 이야기, 책 있음(대온실·필사 제작기): 책 카드는 두고 "독후감" 제목만 뺀다
 *   (HJ 2026-11-27). 본문 소제목이 곧 h2 가 된다
 * 본문 속 "내 기록" 블록만 브라우저에서 채운다(MyRecordBlock) — 페이지는 계속 정적이다.
 *
 * 글은 어드민(/admin/stories)에서 쓰고 stories 테이블에 저장한다(HJ 2026-11-23 C안).
 * 정적 페이지(ISR)로 캐시해 두고, 저장할 때만 다시 만든다(on-demand revalidation).
 * - generateStaticParams: 빌드 때 이미 공개된 글은 미리 만든다
 * - dynamicParams(기본 true): 배포 뒤에 새로 공개한 글도 첫 방문 때 만들어 캐시한다
 * - revalidate 하루: 위 책 카드의 표지·출판사(DB)를 가끔 새로 읽는다
 * 없는 주소는 notFound() — 공개 전 초안 주소도 404 다(RLS 가 공개 글만 준다).
 */
export const revalidate = 86400;

export async function generateStaticParams() {
  const stories = await getPublishedStories();
  return stories.map((story) => ({ slug: story.slug }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const story = await getPublishedStory(slug);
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
  const story = await getPublishedStory(slug);
  if (!story) notFound();

  const { bookId, coverImage } = story;
  const poll = getStoryPoll(slug);
  const book = bookId ? await getStoryBook(bookId) : null;
  // 본문 [[링크카드 /경로]] 표시의 제목·썸네일(표시가 없으면 빈 객체)
  const linkCards = await getLinkCards(story.body);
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
  // "독후감" h2 를 달지 — 책 글이라도 독후감으로 고르지 않았으면 달지 않는다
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
    <PageContainer>
      <JsonLd data={jsonLd} />
      <StoryView id={story.id} slug={story.slug} />
      <StoryArticle
        story={withStoryPoll(story, poll)}
        isReview={isReview}
        linkCards={linkCards}
        renderMyRecord={() => <MyRecordBlock />}
        afterParagraph={
          slug === 'korea-reading-stats-2025'
            ? {
                endsWith: '다음에 읽을 한 권을 골라 보세요.',
                content: <ReadingStatsRecordLink />,
              }
            : undefined
        }
        afterCharacterMap={
          poll
            ? (headingLevel) => (
                <StoryPoll
                  key={poll.slug}
                  headingLevel={headingLevel}
                  poll={poll}
                />
              )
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
