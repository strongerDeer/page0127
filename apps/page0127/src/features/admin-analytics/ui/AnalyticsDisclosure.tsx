'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { ChevronDown } from 'lucide-react';

export const AnalyticsDisclosure = ({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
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
      className='scroll-mt-4 rounded-lg border border-line [&[open]>summary>svg]:rotate-180'
    >
      <summary className='flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent [&::-webkit-details-marker]:hidden'>
        {title}
        <ChevronDown aria-hidden className='size-4 shrink-0 text-text-subtle' />
      </summary>
      <div className='min-w-0 space-y-3 border-t border-line p-3'>
        {children}
      </div>
    </details>
  );
};
