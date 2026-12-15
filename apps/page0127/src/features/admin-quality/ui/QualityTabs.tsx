'use client';

import { useEffect, useState } from 'react';

import type { ReactNode } from 'react';

const tabs = [
  { id: 'member', label: '회원 화면', short: '회원' },
  { id: 'public', label: '공개 화면', short: '공개' },
  { id: 'field', label: '실사용 지표', short: '실사용' },
  { id: 'health', label: '코드와 SEO', short: '코드·SEO' },
] as const;
type Section = (typeof tabs)[number]['id'];

export const QualityTabs = ({
  panels,
}: {
  panels: Record<Section, ReactNode>;
}) => {
  const [active, setActive] = useState<Section>('member');
  useEffect(() => {
    const sync = () =>
      setActive(
        tabs.find((t) => t.id === location.hash.slice(1))?.id ?? 'member'
      );
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);
  const select = (id: Section) => {
    if (active !== id) {
      history.pushState(null, '', '#' + id);
      setActive(id);
    }
  };
  return (
    <div className='space-y-5'>
      <div
        role='tablist'
        aria-label='품질 항목'
        className='grid grid-cols-4 border-b border-line'
      >
        {tabs.map(({ id, label, short }, i) => (
          <button
            key={id}
            type='button'
            role='tab'
            id={id}
            aria-selected={active === id}
            aria-controls={'quality-' + id}
            aria-label={label}
            tabIndex={active === id ? 0 : -1}
            onClick={() => select(id)}
            onKeyDown={(e) => {
              const next = (
                {
                  ArrowRight: i + 1,
                  ArrowLeft: i - 1,
                  Home: 0,
                  End: tabs.length - 1,
                } as Record<string, number>
              )[e.key];
              if (next === undefined) return;
              e.preventDefault();
              const target = tabs[(next + tabs.length) % tabs.length].id;
              document.getElementById(target)?.focus();
              select(target);
            }}
            className='-mb-px min-h-11 scroll-mt-24 border-b-2 border-transparent px-1 text-xs font-semibold text-text-subtle hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-selected:border-primary aria-selected:font-bold aria-selected:text-primary sm:text-sm'
          >
            <span className='sm:hidden'>{short}</span>
            <span className='hidden sm:inline'>{label}</span>
          </button>
        ))}
      </div>
      {tabs.map(({ id }) => (
        <div
          key={id}
          role='tabpanel'
          id={'quality-' + id}
          aria-labelledby={id}
          tabIndex={0}
          hidden={id !== active}
          className='space-y-4'
        >
          {id === active && panels[id]}
        </div>
      ))}
    </div>
  );
};
