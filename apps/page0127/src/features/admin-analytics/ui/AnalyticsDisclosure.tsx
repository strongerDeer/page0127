'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { ChevronDown } from 'lucide-react';

export const AnalyticsDisclosure = ({
  title,
  id,
  icon,
  summary,
  children,
}: {
  title: string;
  id?: string;
  icon?: ReactNode;
  summary?: ReactNode;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (!id) return;
    const reveal = () => {
      if (window.location.hash === `#${id}` && ref.current) {
        ref.current.open = true;
      }
    };
    reveal();
    window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, [id]);

  return (
    <details
      id={id}
      ref={ref}
      className='group/disclosure scroll-mt-4 rounded-lg border border-line bg-background open:border-primary/30'
    >
      <summary
        className={`flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg hover:bg-accent/70 focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden ${icon ? 'px-3 py-2.5 sm:px-4' : 'px-3 py-2'}`}
      >
        {icon && (
          <span
            aria-hidden
            className='grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary [&>svg]:size-4'
          >
            {icon}
          </span>
        )}
        <span className='flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4'>
          <span
            className={
              icon
                ? 'text-base leading-snug font-semibold text-text-strong'
                : 'text-sm font-medium'
            }
          >
            {title}
          </span>
          {summary && (
            <span className='flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs text-text-subtle sm:justify-end'>
              {summary}
            </span>
          )}
        </span>
        <span
          className={
            icon
              ? 'grid size-7 shrink-0 place-items-center rounded-full bg-muted'
              : 'shrink-0'
          }
        >
          <ChevronDown
            aria-hidden
            className='size-4 text-text-subtle transition-transform group-open/disclosure:rotate-180 motion-reduce:transition-none'
          />
        </span>
      </summary>
      <div className='min-w-0 space-y-3 border-t border-line p-3'>
        {children}
      </div>
    </details>
  );
};

export const AnalyticsMetric = ({
  label,
  value,
}: {
  label: string;
  value: string;
}) => (
  <span className='inline-flex items-baseline gap-1 whitespace-nowrap'>
    {label}
    <strong className='text-base leading-snug font-bold text-text-strong tabular-nums'>
      {value}
    </strong>
  </span>
);
