import Link from 'next/link';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { formatChartValue } from '@/entities/story/model/chartBlock';
import { mapThumb } from '@/entities/story/model/mapThumb';
import {
  formatStoryShortDate,
  storyKindLabel,
  storyMapPath,
  storyPath,
} from '@/entities/story/model/paths';
import { StoryPreviewImage } from '@/entities/story/ui/StoryPreviewImage';

import { StoryListThumbnail } from './StoryListThumbnail';

import type { StoryListEntry } from '../model/storyListEntry';
import type { StorySummary } from '@/entities/story';

/**
 * 책 이야기 목록 한 줄 (리스트형, HJ 2026-11-24) — 제목·소개·날짜가 주인공.
 *
 * 오른쪽 작은 그림은 이 순서로 고른다:
 *   ① 대표 이미지(어드민에서 고른 위치로 정사각형 자르기, HJ 2026-11-27)
 *   ② 관계도 그림 윗부분  ③ 본문 첫 차트의 큰 숫자(lead_stat)  ④ 모두 없으면 칸 없음
 */
const SIDE =
  'size-[84px] shrink-0 overflow-hidden rounded-xl border border-line-soft sm:size-28';

const PEOPLE_DOTS = 5;

const LeadStatThumb = ({
  stat,
}: {
  stat: NonNullable<StorySummary['leadStat']>;
}) => {
  // 10명 기준 값을 5칸으로 줄여 그린다(작은 칸에서 10명은 너무 촘촘하다)
  const filled = stat.people === null ? null : stat.people / 2;
  return (
    <div
      aria-hidden
      className={`${SIDE} tint-cool flex flex-col items-center justify-center gap-1.5`}
    >
      <b className='text-xl leading-none tabular-nums text-text-strong sm:text-2xl'>
        {formatChartValue(stat.value)}
        <span className='text-sm'>{stat.unit}</span>
      </b>
      {filled !== null && (
        <span className='grid w-14 grid-cols-5 gap-0.5'>
          {Array.from({ length: PEOPLE_DOTS }, (_, index) => (
            <span
              key={index}
              className='block aspect-[3/5] overflow-hidden rounded-t-[4px] rounded-b-[1px] bg-text-subtle/25'
            >
              <span
                className='block h-full bg-primary'
                style={{
                  width: `${Math.max(0, Math.min(1, filled - index)) * 100}%`,
                }}
              />
            </span>
          ))}
        </span>
      )}
    </div>
  );
};

export const StoryListItem = ({
  story,
  headingLevel = 'h2',
  matchedName,
}: {
  story: Omit<StoryListEntry, 'mapCardCount' | 'characterNames' | 'id'>;
  matchedName?: string;
  /** 목록 페이지는 h2, 글 아래 "다른 이야기"는 h3 */
  headingLevel?: 'h2' | 'h3';
}) => {
  const Heading = headingLevel;
  const thumb = mapThumb(story);
  const mapTitle = story.bookTitle || story.title;
  const articleHref = storyPath(story.slug);
  const mapHref = storyMapPath(story.slug);
  const meta = [story.author, formatStoryShortDate(story.publishedAt)]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className='relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-5 py-5'>
      <div className='flex min-w-0 flex-col gap-1.5'>
        <div className='flex items-center gap-1.5 text-xs font-medium text-text-subtle'>
          <span>{storyKindLabel(story)}</span>
          {thumb && headingLevel === 'h2' && (
            <>
              <span aria-hidden>·</span>
              <IntentPrefetchLink
                href={mapHref}
                aria-label={`${mapTitle} 인물관계도 바로 보기`}
                className='relative z-10 -my-1.5 py-1.5 text-primary hover:underline hover:underline-offset-4'
              >
                인물관계도
              </IntentPrefetchLink>
            </>
          )}
        </div>
        <Heading className='text-lg leading-snug font-semibold wrap-anywhere break-keep text-text-strong'>
          <IntentPrefetchLink
            href={articleHref}
            className='after:absolute after:inset-0 hover:underline hover:underline-offset-4'
          >
            {story.title}
          </IntentPrefetchLink>
        </Heading>
        {story.description && (
          <p className='line-clamp-2 text-sm break-keep text-text-subtle'>
            {story.description}
          </p>
        )}
        {meta && <p className='text-sm text-text-subtle'>{meta}</p>}
        {matchedName && (
          <p className='text-sm text-primary'>등장인물 · {matchedName}</p>
        )}
      </div>
      {story.coverImage ? (
        <div className={SIDE}>
          <StoryListThumbnail
            src={story.coverImage.src}
            width={story.coverImage.width}
            height={story.coverImage.height}
            alt=''
            aria-hidden='true'
            sizes='(min-width: 640px) 112px, 84px'
            className='size-full object-cover'
            // 위치는 DB CHECK·toCoverPosition 이 "가로% 세로%"만 통과시킨 값이다
            style={{ objectPosition: story.coverPosition }}
          />
        </div>
      ) : thumb ? (
        <div className={SIDE}>
          <StoryListThumbnail
            src={thumb.src}
            width={thumb.width}
            height={thumb.height}
            alt=''
            aria-hidden='true'
            sizes='(min-width: 640px) 112px, 84px'
            className='size-full object-cover object-top'
          />
        </div>
      ) : story.leadStat ? (
        <LeadStatThumb stat={story.leadStat} />
      ) : null}
    </div>
  );
};

export const StoryMapCard = ({
  story,
  matchedName,
}: {
  story: StoryListEntry;
  matchedName?: string;
}) => {
  // 세로형 갤러리에서는 전체 그림보다 4:5 카드가 먼저다.
  const thumb = story.mapCards[0] ?? story.mapImage;
  if (!thumb) return null;
  const title = story.bookTitle || story.title;
  return (
    <Link
      prefetch={false}
      href={storyMapPath(story.slug)}
      className='group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary'
    >
      <div className='relative aspect-[4/5] overflow-hidden rounded-xl border border-line bg-sunken transition-colors group-hover:border-primary'>
        <StoryPreviewImage
          src={thumb.src}
          width={thumb.width}
          height={thumb.height}
          sizes='(min-width: 640px) 227px, 45vw'
          alt=''
          aria-hidden='true'
          className='size-full object-contain'
        />
      </div>
      <div className='mt-2 flex flex-wrap items-center gap-x-2 gap-y-1'>
        <h2 className='text-base leading-snug font-semibold wrap-anywhere break-keep text-text-strong group-hover:underline'>
          {title}
          <span className='sr-only'> 인물관계도</span>
        </h2>
        {story.mapCardCount > 0 && (
          <span className='shrink-0 rounded-md bg-sunken px-1.5 py-0.5 text-xs font-medium text-text-subtle'>
            카드 {story.mapCardCount}장
          </span>
        )}
      </div>
      {story.author && (
        <p className='mt-1 text-xs wrap-anywhere break-keep text-text-subtle sm:text-sm'>
          {story.author}
        </p>
      )}
      {matchedName && (
        <p className='mt-1 text-xs text-primary sm:text-sm'>
          등장인물 · {matchedName}
        </p>
      )}
    </Link>
  );
};
