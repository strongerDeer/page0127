'use client';

import { useEffect, useId, useRef } from 'react';

import { Search, X } from 'lucide-react';

import { GnbSearch } from './GnbSearch';

import styles from './MobileBookSearch.module.css';

// 모바일에서는 헤더 자리에, 중간 폭에서는 돋보기 아래에 검색창을 연다.
export const MobileBookSearch = () => {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const positionSearch = () => {
    const rect = button.current?.getBoundingClientRect();
    if (!rect) return;
    const center = rect.left + rect.width / 2;
    dialog.current?.style.setProperty(
      '--from-right',
      `${document.documentElement.clientWidth - center}px`
    );
  };
  const closeSearch = () => {
    const panel = dialog.current;
    if (panel?.open) panel.close();
    if (typeof panel?.hidePopover === 'function') panel.hidePopover();
  };
  useEffect(() => {
    const trigger = button.current;
    if (!trigger) return;
    const onResize = () => {
      if (!trigger.getClientRects().length) closeSearch();
      else if (dialog.current?.getClientRects().length) positionSearch();
    };
    const observer = new ResizeObserver(onResize);
    observer.observe(trigger);
    window.addEventListener('resize', onResize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, []);
  return (
    <>
      <button
        ref={button}
        type='button'
        aria-label='도서 검색'
        aria-haspopup='dialog'
        popoverTarget={id}
        onClick={(event) => {
          const panel = dialog.current;
          if (!panel) return;
          // 탭과 같은 이벤트에서 포커스해야 모바일 키보드가 바로 열린다.
          event.preventDefault();
          positionSearch();
          if (typeof panel.togglePopover === 'function') {
            panel.togglePopover();
            if (!panel.matches(':popover-open')) return;
          } else {
            panel.showModal();
          }
          panel.querySelector('input')?.focus({ preventScroll: true });
        }}
        className='flex size-[44px] items-center justify-center rounded-full text-text-subtle transition-colors motion-safe:active:[&_svg]:scale-90 motion-safe:[&_svg]:transition-transform hover:bg-sunken hover:text-text-strong active:bg-accent'
      >
        <Search strokeWidth={1.8} aria-hidden='true' className='size-[20px]' />
      </button>
      <dialog
        ref={dialog}
        id={id}
        popover='auto'
        aria-label='도서 검색'
        className={`${styles.panel} fixed inset-auto top-0 right-0 m-0 w-full max-w-none border-0 border-b border-line bg-card p-0 text-text-strong sm:top-[73px] sm:rounded-xl sm:border sm:shadow-md`}
      >
        <div className='flex min-h-[64px] items-center gap-1 pl-5 pr-3 min-[360px]:max-sm:pl-6 min-[360px]:max-sm:pr-4 sm:gap-0 sm:pl-3 sm:pr-1'>
          <GnbSearch showSubmit onSubmit={closeSearch} />
          <button
            type='button'
            aria-label='검색 닫기'
            className='shrink-0 grid size-[44px] place-items-center rounded-full text-text-subtle transition-colors motion-safe:active:[&_svg]:scale-90 motion-safe:[&_svg]:transition-transform hover:bg-sunken hover:text-text-strong active:bg-accent'
            popoverTarget={id}
            popoverTargetAction='hide'
            onClick={() => {
              if (dialog.current?.open) dialog.current.close();
            }}
          >
            <X aria-hidden strokeWidth={1.8} className='size-[18px]' />
          </button>
        </div>
      </dialog>
    </>
  );
};
