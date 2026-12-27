'use client';

import { useId, useRef } from 'react';

import { Search } from 'lucide-react';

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
        className='flex size-[44px] items-center justify-center rounded-full text-text-subtle transition-colors hover:bg-sunken hover:text-text-strong'
      >
        <Search aria-hidden='true' className='size-[20px]' />
      </button>
      <dialog
        ref={dialog}
        id={id}
        popover='auto'
        aria-label='도서 검색'
        className='group fixed inset-auto top-[4.25rem] right-[max(1rem,calc((100vw-80rem)/2+2.5rem))] m-0 w-[calc(100vw-2rem)] max-w-sm rounded-md border border-line bg-popover p-4 text-popover-foreground shadow-md'
      >
        <p className='mb-3 text-sm font-semibold text-text-strong'>도서 검색</p>
        <GnbSearch showSubmit onSubmit={closeSearch} />
        <button
          type='button'
          className='absolute top-3 right-4 text-sm'
          onClick={closeSearch}
        >
          닫기
        </button>
      </dialog>
    </>
  );
};
