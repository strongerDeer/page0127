'use client';

import { useId, useRef } from 'react';

import { Search, X } from 'lucide-react';

import { GnbSearch } from './GnbSearch';

// 상단 검색은 항상 헤더 바로 아래에 뜬다. 위치 계산과 바깥 클릭·Esc 처리는 브라우저에 맡긴다.
export const MobileBookSearch = () => {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeSearch = () => {
    const panel = dialog.current;
    if (panel?.open) panel.close();
    if (typeof panel?.hidePopover === 'function') panel.hidePopover();
  };
  return (
    <>
      <button
        type='button'
        aria-label='도서 검색'
        aria-haspopup='dialog'
        popoverTarget={id}
        onClick={(event) => {
          const panel = dialog.current;
          if (!panel) return;
          // 탭과 같은 이벤트에서 포커스해야 모바일 키보드가 바로 열린다.
          event.preventDefault();
          if (typeof panel.togglePopover === 'function') {
            panel.togglePopover();
            if (!panel.matches(':popover-open')) return;
          } else {
            panel.showModal();
          }
          panel.querySelector('input')?.focus({ preventScroll: true });
        }}
        className='flex size-[44px] items-center justify-center rounded-full text-text-subtle transition-colors hover:bg-sunken hover:text-text-strong active:bg-accent'
      >
        <Search strokeWidth={1.8} aria-hidden='true' className='size-[20px]' />
      </button>
      <dialog
        ref={dialog}
        id={id}
        popover='auto'
        aria-label='도서 검색'
        className='fixed inset-auto top-[73px] right-4 m-0 w-[calc(100vw-2rem)] rounded-xl border border-line bg-popover px-4 pb-4 pt-1 text-popover-foreground shadow-md sm:right-6 sm:max-w-sm md:right-10'
      >
        <div className='mb-1 flex items-center justify-between'>
          <p className='text-sm font-semibold text-text-strong'>도서 검색</p>
          <button
            type='button'
            aria-label='검색 닫기'
            className='-mr-[12px] grid size-[44px] place-items-center rounded-full text-text-subtle transition-colors hover:bg-sunken hover:text-text-strong active:bg-accent'
            onClick={closeSearch}
          >
            <X aria-hidden strokeWidth={1.8} className='size-5' />
          </button>
        </div>
        <GnbSearch showSubmit onSubmit={closeSearch} />
      </dialog>
    </>
  );
};
