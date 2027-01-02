'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { Eye, X } from 'lucide-react';

import {
  STORY_PREVIEW_DRAFT,
  STORY_PREVIEW_READY,
  type StoryPreviewDraft,
} from '../model/storyPreview';

import type { RankingBook } from '@/entities/story/model/chartBlock';

const VIEW_LABEL = '공개 화면 미리보기';
const BUTTON_CLASS =
  'inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line px-3 text-xs font-medium hover:bg-accent';

export const StoryPreviewButton = ({
  getDraft,
  rankingBooks,
  alternate,
}: {
  getDraft: () => StoryPreviewDraft;
  rankingBooks?: RankingBook[];
  alternate?: { label: string; getDraft: () => StoryPreviewDraft };
}) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const snapshot = useRef<StoryPreviewDraft | null>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(VIEW_LABEL);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');

  const sendDraft = useCallback(() => {
    if (snapshot.current) {
      frame.current?.contentWindow?.postMessage(
        { type: STORY_PREVIEW_DRAFT, draft: snapshot.current },
        window.location.origin
      );
    }
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.origin === window.location.origin &&
        event.source === frame.current?.contentWindow &&
        event.data === STORY_PREVIEW_READY
      )
        sendDraft();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [sendDraft]);

  useEffect(() => {
    if (
      !open ||
      !snapshot.current ||
      snapshot.current.rankingBooks === rankingBooks
    )
      return;
    snapshot.current = { ...snapshot.current, rankingBooks };
    sendDraft();
  }, [open, rankingBooks, sendDraft]);

  const openPreview = (load: () => StoryPreviewDraft, heading: string) => {
    snapshot.current = load();
    setLabel(heading);
    dialog.current?.showModal();
    setOpen(true);
  };

  return (
    <>
      <button
        type='button'
        className={BUTTON_CLASS}
        onClick={() => openPreview(getDraft, VIEW_LABEL)}
      >
        <Eye aria-hidden className='size-4' />
        {VIEW_LABEL}
      </button>
      {alternate && (
        <button
          type='button'
          className={BUTTON_CLASS}
          onClick={() => openPreview(alternate.getDraft, alternate.label)}
        >
          <Eye aria-hidden className='size-4' />
          {alternate.label}
        </button>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => {
          snapshot.current = null;
          setOpen(false);
        }}
        className='m-auto max-h-[92dvh] w-[min(96vw,1080px)] max-w-none overflow-hidden rounded-xl border border-line bg-background text-text-strong shadow-xl backdrop:bg-black/55'
      >
        <div className='flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 sm:px-4'>
          <h2 id={titleId} className='mr-auto text-sm font-semibold'>
            {label}
          </h2>
          <div
            role='group'
            aria-label='미리보기 화면 크기'
            className='flex rounded-md border border-line p-0.5 text-xs'
          >
            {(['desktop', 'mobile'] as const).map((size) => (
              <button
                key={size}
                type='button'
                aria-pressed={viewport === size}
                className='rounded px-2.5 py-1.5 aria-pressed:bg-accent aria-pressed:font-semibold'
                onClick={() => setViewport(size)}
              >
                {size === 'desktop' ? '데스크톱' : '모바일'}
              </button>
            ))}
          </div>
          <button
            type='button'
            onClick={() => dialog.current?.close()}
            className='rounded p-2 hover:bg-accent'
            aria-label='미리보기 닫기'
          >
            <X aria-hidden className='size-4' />
          </button>
        </div>
        {open && (
          <div className='bg-muted'>
            <iframe
              ref={frame}
              src='/admin/stories/preview'
              title='편집 중인 책 이야기의 공개 화면'
              onLoad={sendDraft}
              className={`mx-auto block h-[78dvh] w-full border-x border-line bg-background ${viewport === 'mobile' ? 'max-w-[390px]' : ''}`}
            />
          </div>
        )}
      </dialog>
    </>
  );
};
