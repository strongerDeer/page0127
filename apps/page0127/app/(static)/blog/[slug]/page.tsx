import Link from 'next/link';
import { notFound } from 'next/navigation';

import { PageContainer } from '@repo/ui';
import { ChevronDown } from 'lucide-react';

import { OG_SIZE } from '@/shared/lib/og/theme';
import { JsonLd } from '@/shared/lib/seo/JsonLd';
import { buildStoryArticleJsonLd } from '@/shared/lib/seo/structuredData';

import { toYes24PurchaseHref } from '@/entities/book/model/bookSource';
import { Yes24BlogAffiliateNotice } from '@/entities/book/ui/Yes24AddonLink';
import {
  absoluteImageUrl,
  formatStoryDate,
  hasMapMarker,
  isBookReview,
  mapThumb,
  StoryMarkdown,
  storyPath,
  storyShareImagePath,
} from '@/entities/story';
import {
  getPublishedStories,
  getPublishedStory,
} from '@/entities/story/server';

import { MyRecordBlock } from '@/features/story-my-record';
import { StoryReactions } from '@/features/story-reactions';

import {
  CharacterList,
  CharacterMap,
  getOfficialShelfBookHref,
  getStoryBook,
  MoreStories,
  OfficialShelfLine,
  StoryBookCard,
} from '@/widgets/story';

import type { Metadata } from 'next';

type PageProps = {
  params: Promise<{ slug: string }>;
};

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/**
 * 책 이야기 한 편 (/blog/[slug]) — "책 관련 이야기 블로그"(HJ 2026-11-24)
 *
 * 두 가지 글:
 * - 책 한 권 글: 책 카드 + 독후감 + 인물관계도 + 등장인물 (전과 같다)
 * - 독서 이야기(bookId 없음): 책 카드·별점·"독후감" 제목 없이 본문(차트 블록 포함)만
 * - 책을 연결했지만 독후감이 아닌 글(isReview false, 필사 소개 등): 책 카드는 두고 "독후감" 제목만 뺀다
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

  const { bookId, mapImage, coverImage } = story;
  const book = bookId ? await getStoryBook(bookId) : null;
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
  const hasCharacters = story.characters.length > 0;
  // 전체 그림이 없어도 카드만 있으면 관계도가 있는 글이다(2026-12-01 혼모노)
  const hasMap = mapThumb(story) !== null;
  // 목차는 칸이 둘 이상일 때만 뜻이 있다 — 본문만 있는 독서 이야기는 그리지 않는다
  const toc = [
    ['#review', isReview ? '독후감' : '본문'],
    ...(hasMap ? [['#character-map', '인물관계도']] : []),
    ...(hasCharacters ? [['#characters', '등장인물']] : []),
  ];
  const mapTitle = story.bookTitle || story.title;
  // 본문에 [[인물관계도]] 줄이 있으면 그 자리에, 없으면 예전처럼 맨 끝에 (HJ 2026-11-30 A안)
  const mapInBody = hasMap && hasMapMarker(story.body);
  /**
   * 관계도 그림 + 등장인물 목록. 둘은 짝이라 같이 움직인다(HJ 2026-11-30: 목록도 그림 아래로).
   * 맨 끝에 둘 때는 페이지의 큰 갈래라 h2.
   * 본문 안에 둘 때는 본문 소제목과 같은 단계 — 독후감 글이면 "독후감" h2 아래라 h3 이어야
   * 뒤따르는 본문 소제목들이 관계도 아래로 잘못 묶이지 않는다. 겉모양(heading-2)은 같다.
   */
  const renderMapSection = (Heading: 'h2' | 'h3') => (
    <>
      {hasMap && (
        <section
          id='character-map'
          className='flex scroll-mt-20 flex-col gap-4'
        >
          <Heading className='heading-2'>{mapTitle} 인물관계도</Heading>
          <CharacterMap
            full={mapImage}
            cards={story.mapCards}
            title={mapTitle}
          />
        </section>
      )}
      {hasCharacters && (
        // 본문 안에서는 위 관계도와 붙여(mt-10), 맨 끝에서는 article 의 gap 이 띄운다
        <section
          id='characters'
          className={`scroll-mt-20 ${mapInBody ? 'mt-10' : ''}`}
        >
          {/*
            처음엔 접어 둔다(HJ 2026-11-30: 그림 아래 글 목록이 길다).
            <details> 라 JS 없이 열리고, 접혀 있어도 글자가 HTML 에 그대로 있어
            검색엔진이 읽는다(이 목록을 둔 이유 — CharacterList 주석).
          */}
          <details className='group'>
            <summary className='flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden'>
              <Heading className='heading-2'>{mapTitle} 등장인물</Heading>
              <span className='inline-flex shrink-0 items-center gap-1 text-sm text-text-subtle'>
                <span className='group-open:hidden'>펼치기</span>
                <span className='hidden group-open:inline'>접기</span>
                <ChevronDown
                  aria-hidden='true'
                  className='size-4 transition-transform group-open:rotate-180'
                />
              </span>
            </summary>
            <div className='mt-5'>
              <CharacterList groups={story.characters} />
            </div>
          </details>
        </section>
      )}
    </>
  );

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
      <article className='mx-auto flex max-w-[720px] flex-col gap-10'>
        <header className='flex flex-col gap-3'>
          <nav aria-label='현재 위치' className='text-sm text-text-subtle'>
            <Link href='/blog' className='hover:text-text-strong'>
              책 이야기
            </Link>
            {story.bookTitle && (
              <>
                <span aria-hidden='true'> › </span>
                {story.bookTitle}
              </>
            )}
          </nav>
          <h1 className='heading-1 break-keep'>{story.title}</h1>
          <p className='text-sm text-text-subtle'>
            <time dateTime={story.publishedAt}>
              {formatStoryDate(story.publishedAt)}
            </time>
          </p>
          {purchaseLink && <Yes24BlogAffiliateNotice />}
        </header>

        {bookId && (
          <StoryBookCard
            purchaseLink={purchaseLink}
            bookId={bookId}
            bookTitle={story.bookTitle}
            author={story.author}
            rating={story.rating}
            book={book}
          />
        )}

        {toc.length > 1 && (
          <nav aria-label='목차' className='flex flex-wrap gap-2'>
            {toc.map(([href, label]) => (
              <a
                key={href}
                href={href}
                className='rounded-full border border-line px-3 py-1 text-sm text-text-subtle transition-colors hover:text-text-strong'
              >
                {label}
              </a>
            ))}
          </nav>
        )}

        <section id='review' className='scroll-mt-20'>
          {isReview && <h2 className='heading-2 mb-5'>독후감</h2>}
          <StoryMarkdown
            body={story.body}
            // 독후감은 위 "독후감" h2 아래라 h3, 그 밖의 글은 본문 소제목이 곧 h2
            headingLevel={isReview ? 3 : 2}
            renderMyRecord={() => <MyRecordBlock />}
            // 관계도 그림이 없으면 표시 줄은 비우고(맨 끝 규칙만 따른다) 두 번 그리지 않는다
            renderCharacterMap={
              mapInBody
                ? () => renderMapSection(isReview ? 'h3' : 'h2')
                : undefined
            }
            // 빈 줄 없이 연달아 넣은 그림 → 카드 슬라이드(HJ 2026-12-07 A안). 제목은 위의 본문 소제목이 맡는다
            renderImageSlider={(images) => (
              <CharacterMap
                full={null}
                cards={images}
                title={mapTitle}
                label={mapTitle}
                priority={false}
              />
            )}
          />
        </section>

        {!mapInBody && renderMapSection('h2')}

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
      </article>
    </PageContainer>
  );
}
