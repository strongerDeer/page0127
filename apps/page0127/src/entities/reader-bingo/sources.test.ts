import { expect, it } from 'vitest';

import { bingoBannerHref, bingoSource, threadsPath } from './sources';
it('빙고 띠지만 경로를 붙이고 기존 캠페인과 해시를 유지한다', () => {
  expect(bingoBannerHref('/book-bingo')).toBe('/book-bingo?from=banner');
  expect(bingoBannerHref('/book-bingo?from=threads&campaign=one#play')).toBe(
    '/book-bingo?from=banner&campaign=one#play'
  );
  for (const path of [
    '/books',
    '/book-bingo-more',
    'https://other.invalid/book-bingo',
  ])
    expect(bingoBannerHref(path)).toBe(path);
});
it('메뉴와 배너 표시가 우선이며 전용 링크와 스레드 방문 도메인을 구분한다', () => {
  expect(bingoSource('?from=toc', 'https://threads.com/')).toBe('toc');
  expect(bingoSource('?from=banner', '')).toBe('banner');
  expect(
    bingoSource(new URL(threadsPath, 'https://example.org').search, '')
  ).toBe('threads');
  expect(bingoSource('?utm_source=Threads', '')).toBe('threads');
  for (const ref of [
    'https://www.threads.com/@someone',
    'https://l.threads.net/',
    'https://threads.net/',
  ])
    expect(bingoSource('', ref)).toBe('threads');
  for (const ref of [
    'https://notthreads.net/',
    'https://threads.com.evil.example/',
    'https://threads.com@example.com',
    'invalid',
    '',
  ])
    expect(bingoSource('?from=unknown', ref)).toBe('other');
});
