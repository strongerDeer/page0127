import { useId } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@repo/ui';
import { Clock3 } from 'lucide-react';

import {
  formatClock,
  TIME_OF_DAY_LABEL,
  timeOfDayAt,
} from '../model/timeOfDay';

const TIME_PRESETS = [5 * 60, 12 * 60, 18 * 60 + 30, 23 * 60];
const timeButton =
  'min-h-10 rounded-lg border border-line px-2.5 text-sm font-medium text-text-body hover:bg-sunken aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary';

export const RoomTimePicker = ({
  now,
  selected,
  onChange,
  triggerClassName,
  iconOnly = false,
}: {
  now: number;
  selected: number | null;
  onChange: (minutes: number | null) => void;
  triggerClassName: string;
  iconOnly?: boolean;
}) => {
  const sliderId = useId();
  const minutes = selected ?? now;
  const sliderMinutes = minutes - (minutes % 15);
  const period = timeOfDayAt(minutes);

  return (
    <Popover>
      <PopoverTrigger
        type='button'
        className={triggerClassName}
        aria-label={iconOnly ? '서재 시간 변경' : undefined}
        title={iconOnly ? '서재 시간 변경' : undefined}
      >
        <Clock3 size={iconOnly ? 16 : 14} aria-hidden='true' />
        {!iconOnly && '시간'}
      </PopoverTrigger>
      <PopoverContent
        aria-label='서재 시간 변경'
        sideOffset={8}
        collisionPadding={12}
        className='grid w-[min(20rem,calc(100vw-1.5rem))] gap-3 rounded-2xl border-line p-4'
      >
        <div className='flex items-center justify-between gap-3'>
          <label htmlFor={sliderId} className='text-sm font-semibold'>
            서재 시각
          </label>
          <span className='text-sm tabular-nums text-text-subtle'>
            <strong className='text-text-strong'>{formatClock(minutes)}</strong>{' '}
            {TIME_OF_DAY_LABEL[period]}
          </span>
        </div>
        <input
          id={sliderId}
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
          className='grid grid-cols-4 gap-1.5'
        >
          {TIME_PRESETS.map((value) => {
            const option = timeOfDayAt(value);
            return (
              <button
                key={value}
                type='button'
                aria-pressed={selected !== null && period === option}
                onClick={() => onChange(value)}
                className={timeButton}
              >
                {TIME_OF_DAY_LABEL[option]}
              </button>
            );
          })}
        </div>
        <button
          type='button'
          aria-pressed={selected === null}
          onClick={() => onChange(null)}
          className={timeButton}
        >
          서울 현재 시각 따라가기
        </button>
      </PopoverContent>
    </Popover>
  );
};
