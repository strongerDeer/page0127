import { describe, expect, it } from 'vitest';

import { flattenTocEntries, getTocGroups, isTocLinkActive } from './tocLinks';

const hrefs = (links: { href: string }[]) => links.map((l) => l.href);

describe('getTocGroups', () => {
  it('비로그인: 하단 탭이 없는 폰을 위해 공식 서재·전체 도서·책 이야기, 그리고 하루 한 번·소개 묶음', () => {
    const { account, main, daily, sub } = getTocGroups({
      isLoggedIn: false,
    });

    expect(account).toEqual([]);
    expect(hrefs(main)).toEqual([
      '/page0127',
      '/books/all',
      '/blog',
      '/book-calendar',
    ]);
    expect(hrefs(flattenTocEntries(daily))).toEqual([
      '/taste-test?from=toc',
      '/book-bingo?from=toc',
      '/sentence',
      '/typing/little-prince',
      '/typing/christmas-carol',
    ]);
    expect(hrefs(sub)).toEqual(['/about', '/updates', '/contact']);
  });

  it('온라인 필사는 1뎁스 이름 아래 작품을 2뎁스로 묶는다', () => {
    const { daily } = getTocGroups({ isLoggedIn: false });
    const typing = daily.find((e) => e.label === '온라인 필사');
    expect(typing && 'children' in typing).toBe(true);
    expect(
      typing && 'children' in typing ? typing.children.map((c) => c.label) : []
    ).toEqual(['어린 왕자', '크리스마스 캐럴']);
  });

  it('로그인: 맨 위에 내 서재에 딸린 곳(PC 프로필 메뉴와 같은 목록)과 설정', () => {
    const { account } = getTocGroups({ isLoggedIn: true, username: 'hj' });
    expect(hrefs(account)).toEqual([
      '/hj/quotes',
      '/books/recap',
      '/hj/badges',
      '/dashboard/taste-analysis',
      '/notifications',
      '/settings',
    ]);
  });

  it('아이디를 아직 모르면(가입 직후) 아이디가 들어가는 주소는 뺀다', () => {
    const { account } = getTocGroups({ isLoggedIn: true, username: null });
    expect(hrefs(account)).toEqual([
      '/books/recap',
      '/dashboard/taste-analysis',
      '/notifications',
      '/settings',
    ]);
  });

  it('로그인: 메뉴 네 칸을 늘 넣는다 — PC ☰ 가 어느 페이지든 같게(2026-12-01 HJ B안)', () => {
    const { main } = getTocGroups({ isLoggedIn: true, username: 'hj' });
    expect(hrefs(main)).toEqual([
      '/hj',
      '/feed',
      '/books/all',
      '/blog',
      '/book-calendar',
    ]);
  });

  it('내 서재 줄은 PC 에서만(폰은 맨 위 이름 줄이 내 서재로 간다)', () => {
    const { main } = getTocGroups({ isLoggedIn: true, username: 'hj' });
    expect(main.filter((l) => l.pcOnly).map((l) => l.href)).toEqual(['/hj']);
  });

  it('아이디를 아직 모르면 내 서재는 뺀다', () => {
    const { main } = getTocGroups({ isLoggedIn: true, username: null });
    expect(hrefs(main)).toEqual([
      '/feed',
      '/books/all',
      '/blog',
      '/book-calendar',
    ]);
  });

  it('같은 곳이 두 묶음에 나오지 않는다', () => {
    const { account, main, daily, sub } = getTocGroups({
      isLoggedIn: true,
      username: 'hj',
    });
    const all = hrefs([
      ...account,
      ...main,
      ...flattenTocEntries(daily),
      ...sub,
    ]);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('isTocLinkActive', () => {
  it('하위 경로도 같은 칸으로 본다 (책 이야기 글 → 책 이야기)', () => {
    expect(
      isTocLinkActive('/blog/some-story', { href: '/blog', label: '' }, null)
    ).toBe(true);
  });

  it('주소 뒤 ?from= 꼬리는 빼고 본다 (성향 테스트·결과 페이지 → 성향 테스트 칸)', () => {
    const link = { href: '/taste-test?from=toc', label: '' };
    expect(isTocLinkActive('/taste-test', link, null)).toBe(true);
    expect(isTocLinkActive('/taste-test/idea-collector', link, null)).toBe(
      true
    );
  });

  it('비슷한 앞부분만 같은 다른 주소는 아니다', () => {
    expect(
      isTocLinkActive('/blogger', { href: '/blog', label: '' }, null)
    ).toBe(false);
  });

  it('내 서재는 정확히 일치할 때만 — 책 상세(/hj/책)는 아니다', () => {
    const myLibrary = { href: '/hj', label: '내 서재' };

    expect(isTocLinkActive('/hj', myLibrary, 'hj')).toBe(true);
    expect(isTocLinkActive('/hj/book-1', myLibrary, 'hj')).toBe(false);
  });
});
