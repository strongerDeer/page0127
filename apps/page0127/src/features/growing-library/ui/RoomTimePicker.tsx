import { useId, useState } from 'react';

import { ChevronDown, Clock3, RotateCcw } from 'lucide-react';

import {
  formatClock,
  TIME_OF_DAY_LABEL,
  timeOfDayAt,
} from '../model/timeOfDay';

const TIME_PRESETS = [5 * 60, 12 * 60, 18 * 60 + 30, 23 * 60];
export const RoomTimePicker = ({
  now,
  selected,
  onChange,
}: {
  now: number;
  selected: number | null;
  onChange: (minutes: number | null) => void;
}) => {
  const [expanded, setExpanded] = useState(false);
  const sliderId = useId();
  const minutes = selected ?? now;
  const sliderMinutes = minutes - (minutes % 15);
  const period = timeOfDayAt(minutes);

  return (
    <div className='grid gap-2'>
      <div className='flex items-center justify-between gap-2'>
        <button
          type='button'
          aria-expanded={expanded}
          aria-controls={sliderId}
          onClick={() => setExpanded(!expanded)}
          className='flex min-h-8 cursor-pointer items-center gap-1.5 text-sm font-semibold text-text-strong'
        >
          <Clock3 size={15} aria-hidden />
          시간대
          <span className='text-xs font-normal text-text-subtle tabular-nums'>
            {formatClock(minutes)}
          </span>
          <ChevronDown
            size={13}
            aria-hidden
            className={expanded ? 'rotate-180' : ''}
          />
        </button>
        <button
          type='button'
          aria-label='서울 현재 시각 따라가기'
          aria-pressed={selected === null}
          onClick={() => onChange(null)}
          className='inline-flex min-h-8 cursor-pointer items-center gap-1 text-xs font-medium text-primary'
        >
          <RotateCcw size={13} aria-hidden />
          서울 현재
        </button>
      </div>
      <input
        id={sliderId}
        hidden={!expanded}
        aria-label='서재 시각'
        type='range'
        min={0}
        max={23 * 60 + 45}
        step={15}
        value={sliderMinutes}
        aria-valuetext={formatClock(sliderMinutes)}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className='w-full accent-primary'
      />
      <div
        role='group'
        aria-label='시간대'
        className='grid grid-cols-4 rounded-xl bg-sunken p-0.5'
      >
        {TIME_PRESETS.map((value) => {
          const option = timeOfDayAt(value);
          return (
            <button
              key={value}
              type='button'
              aria-pressed={selected !== null && period === option}
              onClick={() => onChange(value)}
              className='min-h-[36px] cursor-pointer rounded-[10px] text-[13px] font-medium text-text-body hover:bg-card/70 aria-pressed:bg-card aria-pressed:text-primary'
            >
              {TIME_OF_DAY_LABEL[option]}
            </button>
          );
        })}
      </div>
    </div>
  );
};
