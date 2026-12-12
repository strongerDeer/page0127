'use client';

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';

const DisclosureGroup = createContext<{
  command: { open: boolean };
  setCommand: (command: { open: boolean }) => void;
} | null>(null);

export const AnalyticsDisclosureGroup = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [command, setCommand] = useState({ open: true });
  return (
    <DisclosureGroup.Provider value={{ command, setCommand }}>
      {children}
    </DisclosureGroup.Provider>
  );
};

export const AnalyticsDisclosureControls = () => {
  const group = useContext(DisclosureGroup);
  if (!group) return null;

  return (
    <div
      role='group'
      aria-label='상세 항목 펼침 설정'
      className='inline-flex flex-wrap gap-1.5'
    >
      <button
        type='button'
        onClick={() => group.setCommand({ open: false })}
        className='inline-flex min-h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs font-medium hover:bg-muted'
      >
        <ChevronsDownUp aria-hidden className='size-3.5' />
        모두 접기
      </button>
      <button
        type='button'
        onClick={() => group.setCommand({ open: true })}
        className='inline-flex min-h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs font-medium hover:bg-muted'
      >
        <ChevronsUpDown aria-hidden className='size-3.5' />
        모두 펼치기
      </button>
    </div>
  );
};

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
  const command = useContext(DisclosureGroup)?.command;

  useEffect(() => {
    if (command && ref.current) ref.current.open = command.open;
  }, [command]);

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
      open={command?.open ?? true}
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
