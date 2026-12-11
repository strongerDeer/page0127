import { ROOM_STYLE_OPTIONS, type RoomStyle } from '../model/roomStyle';

export const RoomStylePicker = ({
  value,
  onChange,
  disabled,
}: {
  value: RoomStyle;
  onChange: (style: RoomStyle) => void;
  disabled?: boolean;
}) => (
  <div
    role='group'
    aria-label='서재 스타일'
    className='grid w-full max-w-60 grid-cols-2 gap-2'
  >
    {ROOM_STYLE_OPTIONS.map(({ id, label }) => (
      <button
        key={id}
        type='button'
        disabled={disabled}
        aria-pressed={value === id}
        className='min-w-0 rounded-md border border-line bg-card p-0.5 text-xs font-medium text-text-body outline-offset-2 aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-text-strong disabled:opacity-70'
        onClick={() => onChange(id)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- 144px로 저장한 실제 장면 썸네일 */}
        <img
          width={144}
          height={144}
          src={`/images/library-preview/styles/${id}.webp`}
          alt=''
          className='aspect-square w-full rounded-[3px] object-cover'
        />
        <span className='block py-1'>{label}</span>
      </button>
    ))}
  </div>
);
