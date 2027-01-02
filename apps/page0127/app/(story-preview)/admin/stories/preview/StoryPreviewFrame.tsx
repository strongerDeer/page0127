'use client';

import { useEffect, useState } from 'react';

import { PageContainer } from '@repo/ui';

import { readReadingTrendsDraft } from '@/entities/story/ui/readingTrends2026/readingTrendsDraft';

import {
  STORY_PREVIEW_DRAFT,
  STORY_PREVIEW_READY,
  type StoryPreviewDraft,
} from '@/features/admin-stories/model/storyPreview';
import { MyRecordBlock } from '@/features/story-my-record';
import { getStoryPoll } from '@/features/story-poll/model';

import { StoryArticle } from '@/widgets/story/ui/StoryArticle';
import { StoryBookCard } from '@/widgets/story/ui/StoryBookCard';

export const StoryPreviewFrame = () => {
  const [draft, setDraft] = useState<StoryPreviewDraft | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.origin === window.location.origin &&
        event.source === window.parent &&
        event.data?.type === STORY_PREVIEW_DRAFT &&
        typeof event.data.draft?.body === 'string'
      )
        setDraft(event.data.draft as StoryPreviewDraft);
    };
    window.addEventListener('message', onMessage);
    if (window.parent !== window)
      window.parent.postMessage(STORY_PREVIEW_READY, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!draft)
    return (
      <p role='status' className='p-6 text-sm text-text-subtle'>
        편집기에서 미리볼 내용을 준비하고 있어요.
      </p>
    );
  const bookProps = draft.book && {
    book: draft.book,
    bookId: draft.book.id,
    bookTitle: draft.bookTitle,
    author: draft.author,
    rating: draft.rating,
  };
  return (
    <PageContainer
      className={
        readReadingTrendsDraft(draft.slug, draft.body) ? 'px-0!' : undefined
      }
    >
      <StoryArticle
        story={draft}
        rankingBooks={draft.rankingBooks}
        poll={getStoryPoll(draft.slug, draft.poll)}
        isReview={draft.kind === 'review' && Boolean(draft.book)}
        beforeBody={bookProps && <StoryBookCard {...bookProps} />}
        afterBody={bookProps && <StoryBookCard {...bookProps} variant='end' />}
        renderMyRecord={() => <MyRecordBlock />}
        preview
      />
    </PageContainer>
  );
};
