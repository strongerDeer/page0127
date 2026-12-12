import { FileText, MousePointerClick, Route } from 'lucide-react';

import type { ReactNode } from 'react';

const styles = {
  page: {
    icon: FileText,
    title: '첫 방문 페이지',
    color: 'bg-blue-100 text-blue-900 dark:bg-blue-900/40 dark:text-blue-100',
  },
  channel: {
    icon: Route,
    title: '가입자 유입 채널',
    color:
      'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100',
  },
  button: {
    icon: MousePointerClick,
    title: '로그인·가입 버튼',
    color:
      'bg-violet-100 text-violet-900 dark:bg-violet-900/40 dark:text-violet-100',
  },
} as const;

export const AcquisitionCard = ({
  kind,
  caption,
  items,
  emptyText,
}: {
  kind: keyof typeof styles;
  caption: string;
  items: { key: string; label: ReactNode; count: string }[];
  emptyText: string;
}) => {
  const { icon: Icon, title, color } = styles[kind];

  return (
    <section className='min-w-0 rounded-lg border border-line p-3 sm:p-4'>
      <div className='flex items-start gap-2.5'>
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-lg ${color}`}
        >
          <Icon aria-hidden className='size-4' />
        </span>
        <div className='min-w-0'>
          <h3 className='text-sm font-semibold text-text-strong'>{title}</h3>
          <p className='mt-0.5 text-xs text-text-subtle'>{caption}</p>
        </div>
      </div>
      {items.length === 0 ? (
        <p className='mt-3 text-xs text-text-subtle'>{emptyText}</p>
      ) : (
        <ul className='mt-3 divide-y divide-line/70'>
          {items.map(({ key, label, count }) => (
            <li
              key={key}
              className='flex items-center justify-between gap-2 py-1.5 text-sm'
            >
              <span className='min-w-0 wrap-anywhere text-text-body'>
                {label}
              </span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums ${color}`}
              >
                {count}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
