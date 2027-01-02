import { useId } from 'react';

import { Button, SelectGroup, SelectItem, SelectLabel } from '@repo/ui';
import { Film, ImageIcon, Play } from 'lucide-react';

import { RoomCloseButton } from './RoomCloseButton';
import { RoomSelect } from './RoomSelect';

import type { ShelfBook } from '../model/shelfLayout';

export type LibraryRoomIdentity = {
  title: string | null;
  headline: string | null;
  topics: string[];
  analysis: { date: string; href: string | null } | null;
  goal: number | null;
};

export const videoSaveHint = (count: number) =>
  count > 0 ? `올해 완독한 ${count}권` : '올해 완독한 책이 없어요.';

type Props = {
  year: number;
  count: number;
  videoCount: number;
  saving: 'idle' | 'saving' | 'failed';
  videoFailed: boolean;
  onPlay: () => void;
  onSaveCard: () => void;
  onSaveVideo: () => void;
};

const RecapIllustration = () => (
  <svg
    aria-hidden='true'
    viewBox='0 0 144 100'
    className='w-[40%] max-w-36 shrink-0'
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
    <image
      href='/images/library-preview/props/cat-sleep-v2.webp'
      x='34'
      y='2'
      width='86'
      height='46'
    />
    <path
      fill='#e8ad39'
      d='M21 15q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8M130 33q1 5 5 6-4 1-5 6-1-5-5-6 4-1 5-6'
    />
  </svg>
);

export const RoomYearRecap = ({
  onClose,
  yearBooks,
  yearBook,
  candidates,
  onPickYearBook,
  ...props
}: Props & {
  onClose: () => void;
  yearBooks: ShelfBook[];
  yearBook: ShelfBook | null;
  candidates: ShelfBook[];
  onPickYearBook: (id: string) => void;
}) => {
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
      {yearBooks.length > 0 && (
        <details className='px-5 pt-4 text-sm sm:px-6'>
          <summary className='w-fit cursor-pointer text-text-body underline-offset-4 hover:underline'>
            {yearBook ? `올해의 책 · ${yearBook.title}` : '올해의 책 고르기'}
          </summary>
          <label className='mt-2 grid gap-1.5 text-text-subtle'>
            {year}년 완독한 책
            <RoomSelect
              value={yearBook?.id ?? ''}
              onValueChange={onPickYearBook}
              className='min-h-10 w-full'
              placeholder='책 선택'
            >
              {candidates.length > 1 && (
                <SelectGroup>
                  <SelectLabel>올해의 책 후보</SelectLabel>
                  {candidates.map((book) => (
                    <SelectItem key={book.id} value={book.id}>
                      {book.title}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
              <SelectGroup>
                <SelectLabel>
                  {candidates.length > 1 ? '다른 완독 책' : '완독한 책'}
                </SelectLabel>
                {yearBooks
                  .filter(
                    (book) =>
                      candidates.length < 2 || !candidates.includes(book)
                  )
                  .map((book) => (
                    <SelectItem key={book.id} value={book.id}>
                      {book.title}
                    </SelectItem>
                  ))}
              </SelectGroup>
            </RoomSelect>
          </label>
          <p className='mt-2 text-xs text-text-subtle'>
            선택은 이 미리보기에 적용돼요.
          </p>
        </details>
      )}
      <RecapActions {...props} />
    </>
  );
};

const RecapActions = ({
  videoCount,
  saving,
  videoFailed,
  onPlay,
  onSaveCard,
  onSaveVideo,
}: Props) => {
  const emptyId = useId();
  const busy = saving === 'saving';

  return (
    <div className='space-y-3 px-5 pt-5 pb-6 sm:px-6'>
      <Button
        type='button'
        className='h-12 w-full rounded-xl text-base font-semibold'
        aria-describedby={!videoCount ? emptyId : undefined}
        onClick={onPlay}
        disabled={!videoCount || busy}
      >
        <Play fill='currentColor' aria-hidden='true' />한 해 돌려보기
      </Button>
      <div className='grid grid-cols-2 gap-2.5'>
        <Button
          type='button'
          variant='outline'
          className='h-12 rounded-xl'
          onClick={onSaveCard}
          disabled={busy}
        >
          <ImageIcon aria-hidden='true' />
          {busy ? '이미지 준비 중…' : '이미지 저장'}
        </Button>
        <Button
          type='button'
          variant='outline'
          className='h-12 rounded-xl'
          onClick={onSaveVideo}
          disabled={!videoCount || busy}
          aria-describedby={!videoCount ? emptyId : undefined}
        >
          <Film aria-hidden='true' />
          영상 저장
        </Button>
      </div>
      {!videoCount && (
        <p
          id={emptyId}
          className='pt-1 text-center text-xs leading-5 break-keep text-text-subtle'
        >
          올해 완독한 책이 없어 돌려보기와 영상 저장은 할 수 없어요.
        </p>
      )}
      {(saving === 'failed' || videoFailed) && (
        <p role='alert' className='text-center text-sm'>
          {saving === 'failed' ? '이미지를' : '영상을'} 만들지 못했어요. 다시
          시도해 주세요.
        </p>
      )}
    </div>
  );
};
