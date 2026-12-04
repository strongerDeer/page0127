import Image from 'next/image';
import Link from 'next/link';

import { ArrowRight } from 'lucide-react';

import { mapThumb, storyPath } from '@/entities/story';
import { getPublishedStories } from '@/entities/story/server';

import type { StorySummary } from '@/entities/story';

/** 글에 실제로 들어 있는 것만 칩으로 — 없는 걸 약속하지 않는다 */
const storyChips = (story: StorySummary): string[] => {
  const chips: string[] = [];
  if (mapThumb(story)) chips.push('인물관계도');
  if (story.isReview) chips.push('완독 후기');
  if (story.leadStat) chips.push('숫자로 보는 이야기');
  return chips;
};

/** 카드 위 그림 — 대표 이미지(어드민에서 고른 위치) → 관계도 윗부분 → 없으면 그림 칸 없음 */
const StoryCardImage = ({ story }: { story: StorySummary }) => {
  const image = story.coverImage ?? mapThumb(story);
  if (!image) return null;

  return (
    <div className='h-36 overflow-hidden border-b border-line-soft sm:h-44'>
      <Image
        src={image.src}
        width={image.width}
        height={image.height}
        alt=''
        // story-images 버킷·/images/stories 의 미리 줄인 WEBP 만 온다(storyForm 이 주소를 막는다)
        unoptimized
        className='size-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none'
        style={{
          // 위치는 DB CHECK·toCoverPosition 이 "가로% 세로%"만 통과시킨 값이다
          objectPosition: story.coverImage ? story.coverPosition : 'top',
        }}
      />
    </div>
  );
};

/**
 * 책 정보 페이지 → 책 이야기로 가는 카드. 공개 글이 있는 책에서만 그린다.
 *
 * 2026-12-04 HJ ①안: 테두리 한 줄짜리 링크라 "여기에만 있는 정보"로 안 읽혔다.
 * → 별점 줄 바로 아래로 올리고, 그림(대표 이미지·관계도) + 들어 있는 것(칩) + 버튼으로 키운다.
 *   "끝까지 읽은 책만 직접 정리"라고 밝혀서 편수가 적은 게 오히려 기준으로 읽히게 한다.
 *
 * 공개 글 목록은 한 벌만 캐시해서(getPublishedStories) 책 정보 페이지마다 DB 를 부르지 않는다.
 * 어드민에서 글을 공개하면 책 정보 페이지 캐시도 함께 버린다(revalidateStoryPages).
 * 카드 전체가 링크라 버튼 모양은 <span> 이다(링크 안에 버튼을 넣지 않는다).
 */
export const StoryLinkCard = async ({ bookId }: { bookId: string }) => {
  const stories = await getPublishedStories().catch((error: unknown) => {
    console.warn(
      '[blog] 책 이야기 카드 조회 실패:',
      error instanceof Error ? error.message : error
    );
    return [] as StorySummary[];
  });
  const story = stories.find((item) => item.bookId === bookId);
  if (!story) return null;

  // 책을 연결한 공개 글 수 — "지금 N권" (책 없는 글은 세지 않는다)
  const bookCount = new Set(stories.map((item) => item.bookId).filter(Boolean))
    .size;
  const chips = storyChips(story);

  return (
    <Link
      href={storyPath(story.slug)}
      className='group block overflow-hidden rounded-2xl border border-line tint-cool transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
    >
      <StoryCardImage story={story} />
      <div className='p-4 sm:p-5'>
        <p className='text-xs font-semibold text-primary'>
          page0127. 책 이야기
        </p>
        <p className='mt-1 font-semibold break-keep text-text-strong'>
          {story.title}
        </p>
        {chips.length > 0 && (
          <ul className='mt-3 flex flex-wrap gap-1.5' aria-label='들어 있는 것'>
            {chips.map((chip) => (
              <li
                key={chip}
                className='rounded-full border border-line bg-background px-2.5 py-0.5 text-xs text-text-body'
              >
                {chip}
              </li>
            ))}
          </ul>
        )}
        <span className='mt-4 flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground'>
          책 이야기 읽기
          <ArrowRight
            aria-hidden='true'
            className='size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none'
          />
        </span>
        <p className='mt-2 text-center text-xs break-keep text-text-subtle'>
          page0127.이 끝까지 읽은 책만 직접 정리해요 · 지금 {bookCount}권
        </p>
      </div>
    </Link>
  );
};
