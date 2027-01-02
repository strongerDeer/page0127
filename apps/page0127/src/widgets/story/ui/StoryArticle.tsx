import { ChevronDown } from 'lucide-react';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import {
  defaultFirstHeading,
  formatStoryDate,
  hasMapMarker,
  mapThumb,
  storyKindLabel,
  StoryMarkdown,
  storySection,
} from '@/entities/story';
import { readReadingTrendsDraft } from '@/entities/story/ui/readingTrends2026/readingTrendsDraft';
import { ReadingTrendsPreview } from '@/entities/story/ui/readingTrends2026/ReadingTrendsPreview';

import { StoryPoll } from '@/features/story-poll/ui/StoryPoll';
import { withStoryPoll } from '@/features/story-poll/withStoryPoll';

import { needsSecondTitleLine } from '../model/needsSecondTitleLine';
import { CharacterList } from './CharacterList';
import { CharacterMap } from './CharacterMap';

import type { Story } from '@/entities/story';
import type { StoryPollDefinition } from '@/features/story-poll/model';
import type { ComponentProps, ReactNode } from 'react';

type StoryArticleProps = {
  story: Pick<
    Story,
    | 'slug'
    | 'title'
    | 'bookTitle'
    | 'publishedAt'
    | 'kind'
    | 'body'
    | 'firstHeading'
    | 'mapImage'
    | 'mapCards'
    | 'characters'
  >;
  isReview: boolean;
  beforeBody?: ReactNode;
  afterBody?: ReactNode;
  poll?: StoryPollDefinition;
  afterParagraph?: ComponentProps<typeof StoryMarkdown>['afterParagraph'];
  renderMyRecord?: () => ReactNode;
  linkCards?: ComponentProps<typeof StoryMarkdown>['linkCards'];
  rankingBooks?: ComponentProps<typeof StoryMarkdown>['rankingBooks'];
  preview?: boolean;
};

export const StoryArticle = ({
  story,
  isReview,
  beforeBody,
  afterBody,
  poll,
  afterParagraph,
  renderMyRecord,
  linkCards,
  rankingBooks,
  preview,
}: StoryArticleProps) => {
  const report = readReadingTrendsDraft(story.slug, story.body);
  if (report) {
    return (
      <>
        <ReadingTrendsPreview title={story.title} prose={report} />
        {afterBody && (
          <div className='page-width mx-auto pb-12'>{afterBody}</div>
        )}
      </>
    );
  }

  const renderPoll = (headingLevel: 2 | 3) =>
    poll && (
      <StoryPoll
        key={poll.slug}
        headingLevel={headingLevel}
        poll={poll}
        preview={preview}
      />
    );
  const { body } = withStoryPoll(story, poll);
  const section = storySection(
    body,
    story.firstHeading ?? defaultFirstHeading(story.slug, isReview)
  );
  const hasCharacters = story.characters.length > 0;
  // 전체 그림이 없어도 카드만 있으면 관계도가 있는 글이다(2026-12-01 혼모노)
  const hasMap = mapThumb(story) !== null;
  // 목차는 칸이 둘 이상일 때만 뜻이 있다 — 본문만 있는 독서 이야기는 그리지 않는다
  const toc = [
    ['#review', section.heading || '본문'],
    ...(hasMap ? [['#character-map', '인물관계도']] : []),
    ...(hasCharacters ? [['#characters', '등장인물']] : []),
  ];
  const mapTitle = story.bookTitle || story.title;
  // 본문에 [[인물관계도]] 줄이 있으면 그 자리에, 없으면 예전처럼 맨 끝에 (HJ 2026-11-30 A안)
  const mapInBody = hasMap && hasMapMarker(story.body);
  /**
   * 관계도 그림 + 등장인물 목록. 둘은 짝이라 같이 움직인다(HJ 2026-11-30: 목록도 그림 아래로).
   * 맨 끝에 둘 때는 페이지의 큰 갈래라 h2.
   * 본문 안에 둘 때는 본문 소제목과 같은 단계 — 책 후기라면 본문 h2 아래라 h3 이어야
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
            full={story.mapImage}
            cards={story.mapCards}
            title={mapTitle}
            priority={false}
          />
        </section>
      )}
      {hasMap &&
        poll?.placement !== 'end' &&
        renderPoll(Heading === 'h3' ? 3 : 2)}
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

  return (
    <article
      data-story-article=''
      className='mx-auto flex max-w-[720px] flex-col gap-10'
    >
      <header className='flex flex-col gap-3'>
        <nav aria-label='현재 위치' className='text-sm text-text-subtle'>
          <IntentPrefetchLink href='/blog' className='hover:text-text-strong'>
            책 이야기
          </IntentPrefetchLink>
          {story.bookTitle && (
            <>
              <span aria-hidden='true'> › </span>
              {story.bookTitle}
            </>
          )}
        </nav>
        <h1
          className={
            needsSecondTitleLine(story.title)
              ? 'heading-1 break-keep min-h-[2lh] max-[380px]:min-h-[3lh] md:text-balance'
              : 'heading-1 break-keep'
          }
        >
          {story.title}
        </h1>
        <p className='text-sm text-text-subtle'>
          {story.kind === 'exhibition' && (
            <>
              {storyKindLabel(story)} <span aria-hidden='true'>·</span>{' '}
            </>
          )}
          <time dateTime={story.publishedAt}>
            {formatStoryDate(story.publishedAt)}
          </time>
        </p>
      </header>

      {beforeBody}
      {toc.length > 1 && (
        <nav aria-label='목차' className='flex flex-wrap gap-2'>
          {toc.map(([href, label]) => (
            <a
              key={href}
              href={href}
              className='[overflow-wrap:anywhere] rounded-full border border-line px-3 py-1 text-sm text-text-subtle transition-colors hover:text-text-strong'
            >
              {label}
            </a>
          ))}
        </nav>
      )}

      <section id='review' className='scroll-mt-20'>
        {section.heading && (
          <h2 className='heading-2 mb-5 [overflow-wrap:anywhere]'>
            {section.heading}
          </h2>
        )}
        <StoryMarkdown
          body={section.body}
          afterParagraph={afterParagraph}
          headingLevel={section.heading ? 3 : 2}
          preview={preview}
          renderMyRecord={renderMyRecord}
          linkCards={linkCards}
          rankingBooks={rankingBooks}
          // 관계도 그림이 없으면 표시 줄은 비우고(맨 끝 규칙만 따른다) 두 번 그리지 않는다
          renderCharacterMap={
            mapInBody
              ? () => renderMapSection(section.heading ? 'h3' : 'h2')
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

      {(poll?.placement === 'end' || (!hasMap && poll?.placement === 'map')) &&
        renderPoll(2)}
      {afterBody}
    </article>
  );
};
