import type { MouseEvent } from 'react';

export const resolveLibrarySection = (
  requested: string | null,
  isOwner: boolean
) =>
  requested === 'stats' ||
  (isOwner && (requested === 'taste' || requested === 'notes'))
    ? requested
    : 'shelf';

// Next의 useSearchParams와 뒤로/앞으로 가기를 유지하면서 같은 서재에서만 전환한다.
export function openLibraryTab(href: string) {
  if (window.location.href !== new URL(href, window.location.href).href)
    window.history.pushState(null, '', href);
  const nav = document.getElementById('library-tabs');
  if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView();
}

export function selectLibraryTab(event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.currentTarget.pathname !== window.location.pathname
  )
    return;
  event.preventDefault();
  openLibraryTab(event.currentTarget.href);
}
