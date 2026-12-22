import { useId, useRef, useState } from 'react';

import { Button } from '@repo/ui';
import { ChevronDown, ChevronRight, Film, ImageIcon, LockKeyhole, Play } from 'lucide-react';

import { RoomCloseButton } from './RoomCloseButton';

type Props = {
  year: number;
  count: number;
  publicCount: number;
  saving: 'idle' | 'saving' | 'failed';
  videoFailed: boolean;
  onPlay: () => void;
  onSaveCard: () => void;
  onSaveVideo: () => void;
};

const RecapIllustration = ({ compact = false }: { compact?: boolean }) => (
  <svg
    aria-hidden='true'
    viewBox='0 0 144 100'
    className={compact ? 'w-[29%] max-w-28 shrink-0' : 'w-[40%] max-w-36 shrink-0'}
  >
    <ellipse cx='74' cy='91' rx='64' ry='5' fill='#234578' opacity='.12' />
    <path d='M25 72h99v18H25a9 9 0 0 1 0-18' fill='#3265b2' />
    <path d='M28 75h94v12H28a6 6 0 0 1 0-12' fill='#fff6df' />
    <path d='M34 79h87M30 83h91' stroke='#e5d4b7' />
    <path d='M56 78h9v16l-4.5-3-4.5 3z' fill='#e77d55' />
    <path d='M32 58h93a8 8 0 0 1 0 16H32z' fill='#84accf' />
    <path d='M34 60h89a5.5 5.5 0 0 1 0 11H34z' fill='#fff9ec' />
    <path d='M35 63h81M35 67h89' stroke='#eddec4' />
    <path d='M33 47h79v13H33a6.5 6.5 0 0 1 0-13' fill='#e7a34c' />
    <path d='M36 49h74v9H36a4.5 4.5 0 0 1 0-9' fill='#fff2cf' />
    <ellipse cx='75' cy='47' rx='39' ry='3.5' fill='#74401c' opacity='.15' />
    <image href='/images/library-preview/props/cat-sleep-v2.webp' x='34' y='2' width='86' height='46' />
    <path fill='#e8ad39' d='M21 15q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8M130 33q1 5 5 6-4 1-5 6-1-5-5-6 4-1 5-6' />
  </svg>
);

export const RoomYearRecapCard = ({
  onOpenSheet,
  ...props
}: Props & { onOpenSheet?: () => void }) => {
  const [expanded, setExpanded] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const actionsId = useId();
  const Chevron = onOpenSheet ? ChevronRight : ChevronDown;

  const toggle = () => {
    setExpanded(!expanded);
    if (!expanded) {
      requestAnimationFrame(() => {
        cardRef.current?.scrollIntoView({ block: 'nearest' });
      });
    }
  };

  return (
    <div
      ref={cardRef}
      className='scroll-m-4 rounded-2xl border border-primary/15 bg-card text-text-strong'
    >
      <button
        type='button'
        className={`flex w-full cursor-pointer items-center gap-2 bg-gradient-to-br from-[#f5f9ff] to-[#e3eeff] px-4 py-3.5 text-left hover:to-[#d6e6ff] focus-visible:outline-2 focus-visible:outline-primary dark:from-[#192942] dark:to-[#233d60] ${expanded ? 'rounded-t-2xl' : 'rounded-2xl'}`}
        aria-haspopup={onOpenSheet ? 'dialog' : undefined}
        aria-expanded={onOpenSheet ? undefined : expanded}
        aria-controls={expanded ? actionsId : undefined}
        onClick={onOpenSheet ?? toggle}
      >
        <span className='flex-1 break-keep'>
          <span className='block text-base font-bold'>{props.year}년 독서 결산</span>
          <span className='mt-1 block text-sm leading-5 text-text-body'>
            {props.count ? (
              <>
                올해 <strong className='text-primary'>{props.count.toLocaleString('ko-KR')}권</strong>을 읽었어요.
              </>
            ) : (
              '올해 첫 완독을 기다리고 있어요.'
            )}
          </span>
        </span>
        <RecapIllustration compact />
        <Chevron
          aria-hidden='true'
          size={18}
          className={`shrink-0 text-text-subtle motion-safe:transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div id={actionsId}>
          <RecapActions {...props} />
        </div>
      )}
    </div>
  );
};

export const RoomYearRecap = ({
  onClose,
  ...props
}: Props & { onClose: () => void }) => {
  const { year, count } = props;
  return (
    <>
      <div className='bg-gradient-to-br from-[#f5f9ff] to-[#e3eeff] px-5 pt-4 pb-5 sm:px-6 dark:from-[#192942] dark:to-[#233d60]'>
        <div className='flex items-center justify-between'>
          <h2 className='text-lg font-bold'>{year}년 독서 결산</h2>
          <div className='-mr-2'>
            <RoomCloseButton label='독서 결산 닫기' onClose={onClose} />
          </div>
        </div>
        <div className='mt-1 flex items-end justify-between gap-2'>
          {count ? (
            <p className='mb-2 flex flex-wrap items-baseline gap-x-1.5 font-bold'>
              <span className='text-5xl leading-none tracking-tight text-primary'>
                {count.toLocaleString('ko-KR')}
              </span>
              <span className='text-lg'>권 완독</span>
            </p>
          ) : (
            <p className='mb-2 text-sm leading-relaxed break-keep text-text-body'>
              올해 첫 책을 완독하면 돌려보기가 열려요.
            </p>
          )}
          <RecapIllustration />
        </div>
      </div>
      <RecapActions {...props} />
    </>
  );
};

const RecapActions = ({
  count,
  publicCount,
  saving,
  videoFailed,
  onPlay,
  onSaveCard,
  onSaveVideo,
}: Props) => {
  const privacyId = useId();
  const busy = saving === 'saving';
  const playbackId = useId();
  const privacy = publicCount
    ? `저장 파일엔 공개한 책만 담겨요. 올해 완독한 공개 책은 ${publicCount.toLocaleString('ko-KR')}권이에요.`
    : count
      ? '올해 완독한 공개 도서가 없어 영상은 저장할 수 없어요.'
      : '이미지에는 공개한 책만 담겨요.';

  return (
    <div className='space-y-3 px-5 pt-5 pb-6 sm:px-6'>
      <Button
        type='button'
        className='h-12 w-full rounded-xl text-base font-semibold'
        aria-describedby={count ? playbackId : undefined}
        onClick={onPlay}
        disabled={!count || busy}
      >
        <Play fill='currentColor' aria-hidden='true' />
        한 해 돌려보기
      </Button>
      {count > 0 && (
        <p id={playbackId} className='text-center text-xs leading-5 text-text-subtle'>
          나만 보는 돌려보기에는 비공개 책도 보여요.
        </p>
      )}
      <div className='grid grid-cols-2 gap-2.5'>
        <Button
          type='button'
          variant='outline'
          className='h-12 rounded-xl'
          onClick={onSaveCard}
          disabled={busy}
          aria-describedby={privacyId}
        >
          <ImageIcon aria-hidden='true' />
          {busy ? '이미지 준비 중…' : '이미지 저장'}
        </Button>
        <Button
          type='button'
          variant='outline'
          className='h-12 rounded-xl'
          onClick={onSaveVideo}
          disabled={!publicCount || busy}
          aria-describedby={privacyId}
        >
          <Film aria-hidden='true' />
          영상 저장
        </Button>
      </div>
      <p id={privacyId} className='flex items-start justify-center gap-1.5 pt-1 text-xs leading-5 break-keep text-text-subtle'>
        <LockKeyhole aria-hidden='true' className='mt-0.5 size-3.5 shrink-0' />
        {privacy}
      </p>
      {(saving === 'failed' || videoFailed) && (
        <p role='alert' className='text-center text-sm'>
          {saving === 'failed' ? '이미지를' : '영상을'} 만들지 못했어요. 다시 시도해 주세요.
        </p>
      )}
    </div>
  );
};
