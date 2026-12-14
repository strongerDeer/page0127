import Image from 'next/image';

import { ArrowRight } from 'lucide-react';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { shouldResizeStoryImage } from '@/entities/story/model/bodyImage';
import { mapThumb } from '@/entities/story/model/mapThumb';

import type { StorySummary } from '@/entities/story';

type BannerStory = Pick<
  StorySummary,
  | 'title'
  | 'description'
  | 'kind'
  | 'leadStat'
  | 'mapImage'
  | 'mapCards'
  | 'shareImage'
  | 'coverImage'
  | 'coverPosition'
>;

/** 글에 실제로 들어 있는 것만 칩으로 — 없는 걸 약속하지 않는다 */
const storyChips = (story: BannerStory): string[] => {
  const chips: string[] = [];
  if (mapThumb(story)) chips.push('인물관계도');
  if (story.kind === 'review') chips.push('완독 후기');
  if (story.leadStat) chips.push('숫자로 보는 이야기');
  return chips;
};

/** 공유용 가로 그림을 먼저 쓰고, 이미지 칸을 가득 채운다. */
const StoryCardImage = ({ story }: { story: BannerStory }) => {
  const image = story.shareImage ?? story.coverImage ?? mapThumb(story);
  if (!image) return null;
  // 위치는 DB CHECK·toCoverPosition 이 "가로% 세로%"만 통과시킨 값이다
  const objectPosition =
    image === story.shareImage
      ? 'center'
      : image === story.coverImage
        ? story.coverPosition
        : 'top';

  return (
    <div className='relative aspect-[1200/630] shrink-0 overflow-hidden border-b border-line-soft bg-sunken @min-[36rem]/story:aspect-auto @min-[36rem]/story:w-[min(38%,20rem)] @min-[36rem]/story:border-r @min-[36rem]/story:border-b-0'>
      <Image
        src={image.src}
        width={image.width}
        height={image.height}
        alt=''
        aria-hidden='true'
        sizes='(min-width: 640px) 320px, calc(100vw - 48px)'
        unoptimized={!shouldResizeStoryImage(image)}
        className='absolute inset-0 size-full object-cover'
        style={{ objectPosition }}
      />
    </div>
  );
};

export const StoryLinkBanner = ({
  story,
  href,
}: {
  story: BannerStory;
  href: string;
}) => {
  const chips = storyChips(story);

  return (
    <div className='@container/story'>
      {/* 카드가 화면에 보이기만 해도 글 전체와 관계도 JS까지 받지 않도록 한다. */}
      <IntentPrefetchLink
        href={href}
        className='group block overflow-hidden rounded-2xl border border-line bg-card transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary @min-[36rem]/story:flex'
      >
        <StoryCardImage story={story} />
        <div className='min-w-0 p-4 @min-[36rem]/story:flex @min-[36rem]/story:flex-1 @min-[36rem]/story:flex-col @min-[36rem]/story:p-5'>
          <p className='text-xs font-semibold text-primary'>
            page0127. 책 이야기
          </p>
          <p className='mt-1 font-semibold wrap-anywhere break-keep text-text-strong'>
            {story.title}
          </p>
          {story.description && (
            // 그림 옆 빈자리를 채우고 "무슨 글인지"를 먼저 알려 준다 — 두 줄까지만
            <p className='mt-1 line-clamp-2 text-sm wrap-anywhere break-keep text-text-subtle'>
              {story.description}
            </p>
          )}
          {chips.length > 0 && (
            <ul
              className='mt-3 flex flex-wrap gap-1.5'
              aria-label='들어 있는 것'
            >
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
          <span className='mt-4 flex items-center justify-between gap-3 border-t border-line pt-3 text-sm font-semibold text-text-strong'>
            책 이야기 읽기
            <span className='flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none'>
              <ArrowRight aria-hidden='true' className='size-4' />
            </span>
          </span>
        </div>
      </IntentPrefetchLink>
    </div>
  );
};
