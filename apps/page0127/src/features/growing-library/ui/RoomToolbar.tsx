import { type Ref, useImperativeHandle, useState } from 'react';

import { MessageSquareText, Minus, Palette, Plus, Trophy } from 'lucide-react';

export const roomIconButton =
  'relative inline-flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full text-white hover:bg-white/15 disabled:cursor-default disabled:opacity-40 data-[state=open]:bg-white data-[state=open]:text-primary max-[374px]:w-[36px] max-[340px]:w-[32px]';

export const showAnnualRecap = (
  visitor: boolean,
  month: number,
  year: number,
  cardYear: number
) => !visitor && month === 12 && year === cardYear;

export const RoomActions = ({
  guestbookLabel,
  unread,
  onGuestbook,
  recapYear,
  onRecap,
  onCustomize,
  preview,
}: {
  guestbookLabel: string;
  unread: number;
  onGuestbook: () => void;
  recapYear?: number;
  onRecap: () => void;
  onCustomize?: (button: HTMLButtonElement) => void;
  preview: boolean;
}) => (
  <>
    <button
      type='button'
      className={roomIconButton}
      aria-label={
        unread ? `${guestbookLabel} · 새 글 ${unread}개` : guestbookLabel
      }
      aria-haspopup='dialog'
      onClick={onGuestbook}
    >
      <MessageSquareText size={18} aria-hidden />
      {unread > 0 && (
        <span
          aria-hidden
          className='absolute top-0 right-0 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 font-bold text-white'
        >
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </button>
    {recapYear && (
      <button
        type='button'
        className={roomIconButton}
        aria-label={`${recapYear}년 독서 결산`}
        aria-haspopup='dialog'
        onClick={onRecap}
      >
        <Trophy className='text-amber-300' size={18} aria-hidden />
      </button>
    )}
    {onCustomize && (
      <button
        type='button'
        className={roomIconButton}
        aria-label={preview ? '미리보기 설정' : '서재 꾸미기'}
        aria-haspopup='dialog'
        onClick={(event) => onCustomize(event.currentTarget)}
      >
        <Palette size={18} aria-hidden />
      </button>
    )}
  </>
);

// 핀치 중에는 그림을 CSS로만 확대한다. 숫자만 갱신해 책장을 매 프레임 다시 그리지 않는다.
export const RoomZoomControls = ({
  zoom,
  fit,
  max,
  onStep,
  onReset,
  previewRef,
}: {
  zoom: number;
  fit: boolean;
  max: number;
  onStep: (direction: -1 | 1) => void;
  onReset: () => void;
  previewRef: Ref<(value: number | null) => void>;
}) => {
  const [preview, setPreview] = useState<number | null>(null);
  useImperativeHandle(previewRef, () => setPreview, []);
  const percent = Math.round((preview ?? zoom) * 100);
  return (
    <div
      role='group'
      aria-label='서재 배율'
      className='flex shrink-0 items-center before:mx-1 before:h-4 before:w-px before:bg-white/30 after:mx-1 after:h-4 after:w-px after:bg-white/30'
    >
      <button
        type='button'
        className={roomIconButton}
        aria-label='서재 축소'
        onClick={() => onStep(-1)}
        disabled={fit || zoom <= 1}
      >
        <Minus size={16} aria-hidden />
      </button>
      <button
        type='button'
        className='h-[40px] w-[44px] cursor-pointer rounded-full text-[13px] font-semibold text-white tabular-nums hover:bg-white/15'
        aria-label={`${percent}% · 기본 구도로 돌아가기`}
        onClick={onReset}
      >
        {percent}%
      </button>
      <button
        type='button'
        className={roomIconButton}
        aria-label='서재 확대'
        onClick={() => onStep(1)}
        disabled={!fit && zoom >= max}
      >
        <Plus size={16} aria-hidden />
      </button>
    </div>
  );
};
