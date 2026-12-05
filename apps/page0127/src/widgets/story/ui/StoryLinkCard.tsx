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

/**
 * 카드 그림 — 공유용 가로 그림(1200×630) → 대표 이미지 → 관계도 → 없으면 그림 칸 없음.
 *
 * 2026-12-05 HJ B안: 틀을 OG 비율(1.91:1)로 고정하고 그림을 자르지 않는다.
 * 예전엔 폰 144px 띠·PC 세로 칸에 4:5 그림을 object-cover 로 넣어서 위쪽만 보이거나 양옆이 잘렸다.
 * - 가로 그림이 있으면 틀과 비율이 같아 그대로 꽉 찬다
 * - 없으면(정사각형 대표·세로 관계도) 같은 틀 가운데에 통째로 놓고 남는 자리는 옅은 바탕
 *
 * 폰: 카드 위에 폭 가득. PC(sm 이상): 왼쪽에 폭 320px(높이 168px)로 안쪽 여백을 두고 세로 가운데.
 * 그림 높이가 화면 폭과 무관하게 정해지므로 글이 길어도 그림이 늘어나거나 잘리지 않는다.
 */
const StoryCardImage = ({ story }: { story: StorySummary }) => {
  const image = story.shareImage ?? story.coverImage ?? mapThumb(story);
  if (!image) return null;
  const fills = image === story.shareImage;

  return (
    <div className='shrink-0 sm:w-80 sm:self-center sm:p-4 sm:pr-0'>
      <div
        className={`aspect-[1200/630] overflow-hidden border-b border-line-soft sm:rounded-xl sm:border ${fills ? '' : 'bg-sunken'}`}
      >
        <Image
          src={image.src}
          width={image.width}
          height={image.height}
          alt=''
          // story-images 버킷·/images/stories 의 미리 줄인 WEBP 만 온다(storyForm 이 주소를 막는다)
          unoptimized
          className={`size-full transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none ${fills ? 'object-cover' : 'object-contain'}`}
        />
      </div>
    </div>
  );
};

/**
 * 책 정보 페이지 → 책 이야기로 가는 카드. 공개 글이 있는 책에서만 그린다.
 *
 * 2026-12-04 HJ ①안: 테두리 한 줄짜리 링크라 "여기에만 있는 정보"로 안 읽혔다.
 * → 별점 줄 바로 아래로 올리고, 그림(대표 이미지·관계도) + 들어 있는 것(칩) + 버튼으로 키운다.
 * 2026-12-05 HJ: 카드 바탕은 흰색(bg-card), 읽기 버튼은 브랜드 파랑(primary).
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

  const chips = storyChips(story);

  return (
    <Link
      href={storyPath(story.slug)}
      className='group block overflow-hidden rounded-2xl border border-line bg-card transition-shadow hover:shadow-md sm:flex focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
    >
      <StoryCardImage story={story} />
      <div className='p-4 sm:flex sm:min-w-0 sm:flex-1 sm:flex-col sm:p-5'>
        <p className='text-xs font-semibold text-primary'>
          page0127. 책 이야기
        </p>
        <p className='mt-1 font-semibold break-keep text-text-strong'>
          {story.title}
        </p>
        {story.description && (
          // 그림 옆 빈자리를 채우고 "무슨 글인지"를 먼저 알려 준다 — 두 줄까지만
          <p className='mt-1 line-clamp-2 text-sm break-keep text-text-subtle'>
            {story.description}
          </p>
        )}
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
        {/* 읽으러 가는 자리 — 큰 파란 버튼은 아래 미리보기 카드 버튼과 겹쳐 무거웠다(HJ B안 2026-12-04).
            구분선 아래 한 줄 + 원형 화살표. 카드 전체가 링크라 <span> 이다 */}
        {/* PC 에선 글이 그림보다 짧을 때 남는 자리를 채워 읽기 줄을 카드 바닥에 붙인다 */}
        <span
          aria-hidden='true'
          className='hidden sm:block sm:min-h-4 sm:flex-1'
        />
        <span className='mt-4 flex items-center justify-between border-t border-line pt-3 text-sm font-semibold text-text-strong sm:mt-0'>
          책 이야기 읽기
          <span className='flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none'>
            <ArrowRight aria-hidden='true' className='size-4' />
          </span>
        </span>
      </div>
    </Link>
  );
};
