'use client';

import { useEffect, useRef, useState } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@repo/ui';
import { Info } from 'lucide-react';

export const Yes24AddonTooltip = () => {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const trigger = useRef<HTMLButtonElement>(null);

  const show = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };

  const leave = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (document.activeElement !== trigger.current) setOpen(false);
    }, 180);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          ref={trigger}
          type='button'
          aria-label='예스24 제휴 안내'
          onMouseEnter={show}
          onMouseLeave={leave}
          onFocus={show}
          onBlur={() => setOpen(false)}
          onClick={(event) => {
            event.preventDefault();
            show();
          }}
          className='group absolute -top-3 -right-3 inline-flex size-8 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ring'
        >
          <span className='inline-flex size-[22px] items-center justify-center rounded-full border border-line bg-white text-slate-600 transition-colors group-hover:bg-slate-50 group-hover:text-slate-900 dark:bg-card dark:text-text-subtle dark:group-hover:bg-muted dark:group-hover:text-text-strong'>
            <Info aria-hidden='true' className='size-3.5' />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label='예스24 제휴 안내'
        align='center'
        side='top'
        sideOffset={6}
        className='w-64 max-w-[calc(100vw-2rem)] rounded-xl border-line bg-card px-3.5 py-3 text-sm leading-relaxed break-keep text-text-body'
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onMouseEnter={show}
        onMouseLeave={leave}
      >
        이 링크로 책을 구매하면 page0127.이 예스24에서 소정의 수수료를 받을 수
        있어요.
      </PopoverContent>
    </Popover>
  );
};
