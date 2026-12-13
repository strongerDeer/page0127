import { cn } from '@repo/ui';
import { ChevronDown } from 'lucide-react';

import type { ComponentProps } from 'react';

export const RoomSelect = ({
  className,
  ...props
}: ComponentProps<'select'>) => (
  <span className='relative inline-flex min-w-0 max-w-full items-center'>
    <select
      {...props}
      className={cn(
        'w-full min-w-0 appearance-none rounded-md border border-line bg-card py-1.5 ps-3 pe-9 text-text-strong forced-colors:appearance-auto',
        className
      )}
    />
    <ChevronDown
      aria-hidden='true'
      className='pointer-events-none absolute end-3 size-4 text-text-subtle forced-colors:hidden'
    />
  </span>
);
