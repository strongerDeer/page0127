'use client';

import { useEffect, useId, useRef, useState } from 'react';

import { Popover, PopoverAnchor, PopoverContent } from '@repo/ui';
import { Info } from 'lucide-react';

import type { ReactNode } from 'react';

export const QualityHelp = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => {
  const id = useId();
  const [mode, setMode] = useState<'hover' | 'focus' | 'pinned' | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => () => clearTimeout(timer.current), []);
  const leave = () => {
    cancel();
    timer.current = setTimeout(
      () => setMode((current) => (current === 'hover' ? null : current)),
      150
    );
  };
  return (
    <Popover
      open={!!mode}
      onOpenChange={(open) => {
        if (!open) setMode(null);
      }}
    >
      <PopoverAnchor asChild>
        <button
          ref={button}
          type='button'
          aria-label={label + ' 도움말'}
          aria-describedby={mode ? id : undefined}
          className='inline-flex size-7 shrink-0 items-center justify-center text-text-subtle hover:text-primary focus-visible:outline-2 focus-visible:outline-ring'
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') {
              cancel();
              setMode((current) => current ?? 'hover');
            }
          }}
          onPointerLeave={leave}
          onFocus={(e) => {
            if (e.currentTarget.matches(':focus-visible')) setMode('focus');
          }}
          onBlur={() => setMode(null)}
          onClick={() => {
            cancel();
            setMode((current) => (current === 'pinned' ? null : 'pinned'));
          }}
        >
          <Info aria-hidden size={15} />
        </button>
      </PopoverAnchor>
      <PopoverContent
        role='tooltip'
        id={id}
        side='top'
        collisionPadding={12}
        className='max-h-[var(--radix-popover-content-available-height)] w-72 max-w-[calc(100vw-1.5rem)] space-y-1.5 overflow-y-auto border-line bg-card p-3 text-sm font-normal leading-relaxed text-text-body'
        onPointerEnter={cancel}
        onPointerLeave={leave}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          if (button.current?.contains(e.target as Node)) e.preventDefault();
        }}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
};
