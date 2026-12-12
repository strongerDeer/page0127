import { Info } from 'lucide-react';

import type { ReactNode } from 'react';

export const AdminMetricHelp = ({ children }: { children: ReactNode }) => (
  <details className='group relative shrink-0'>
    <summary className='flex min-h-8 cursor-pointer list-none items-center gap-1.5 rounded-md px-2 text-xs font-medium text-text-subtle hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring group-open:bg-muted [&::-webkit-details-marker]:hidden'>
      <Info aria-hidden className='size-3.5' />
      집계 기준
    </summary>
    <div className='absolute top-full right-0 z-20 mt-1 w-64 max-w-[calc(100vw-4rem)] rounded-lg border border-line bg-card p-3 text-xs leading-relaxed text-text-body shadow-md'>
      {children}
    </div>
  </details>
);
