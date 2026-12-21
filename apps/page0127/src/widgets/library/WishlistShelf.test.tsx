import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import * as shelfControls from '@/features/stats/ui/ShelfControls';

import { ViewTabs } from '@/widgets/dashboard/ViewTabs';

import { bingoOwnerId } from './bingo/visibility';
import { sortWishlist } from './sortWishlist';
import { WishlistShelf } from './WishlistShelf';

const books = [
  createTestBook({
    id: 'old',
    status: 'want_to_read',
    title: '나무',
    category: '국내도서-에세이',
    created_at: '2026-03-01T13:00:00Z',
  }),
  createTestBook({
    id: 'new',
    status: 'want_to_read',
    title: '가을',
    category: '국내도서-소설/시/희곡',
    created_at: '2026-03-01T15:00:00Z',
  }),
  createTestBook({
    id: 'middle',
    status: 'want_to_read',
    title: '달',
    category: '국내도서-에세이',
    created_at: '2026-03-01T14:00:00Z',
  }),
];

describe('읽고 싶어요', () => {
  it.each([
    ['created_at-desc', ['new', 'middle', 'old']],
    ['created_at-asc', ['old', 'middle', 'new']],
    ['title-asc', ['new', 'old', 'middle']],
    ['title-desc', ['middle', 'old', 'new']],
    ['category-asc', ['middle', 'old', 'new']],
  ] as const)('%s 기준으로 원본을 바꾸지 않고 정렬한다', (option, expected) => {
    expect(sortWishlist(books, option).map((book) => book.id)).toEqual(
      expected
    );
    expect(books.map((book) => book.id)).toEqual(['old', 'new', 'middle']);
  });

  it('제목·저자·출판사 부분 일치 후 정렬하며 가린 출판사와 빈 값은 제외한다', () => {
    const list = books.map((b, i) => ({
      ...b,
      author: i === 1 ? 'Anne' : null,
      publisher: i === 0 ? null : '문학동네',
      is_masked: i === 1,
    }));
    const search = (q: string) =>
      sortWishlist(list, 'created_at-desc', q).map((b) => b.id);
    expect(search(' 문학동 ')).toEqual(['middle']);
    expect(search('나무')).toEqual(['old']);
    expect(search('   ')).toEqual(['new', 'middle', 'old']);
    expect(search('없음')).toEqual([]);
    expect(
      sortWishlist([{ ...list[1], is_masked: false }], 'title-asc', 'ANN')
    ).toHaveLength(1);
  });

  it('같은 시리즈는 권 번호를 숫자로 비교한다', () => {
    const series = ['여행 10', '여행 2'].map((title) =>
      createTestBook({ title, status: 'want_to_read' })
    );
    expect(sortWishlist(series, 'title-asc').map((book) => book.title)).toEqual(
      ['여행 2', '여행 10']
    );
  });

  it('책등에서 담은 순서대로 상세 링크를 열고 표지와 정렬도 선택할 수 있다', () => {
    const html = renderToStaticMarkup(
      <WishlistShelf books={books} bookHref={(book) => '/me/' + book.id} />
    );
    expect(html).toContain('검색');
    expect(html).toContain('책등');
    expect(html).toContain('표지');
    expect(html).toContain('aria-label="정렬 기준"');
    expect(html.match(/href="\/me\/\w+"/g)).toEqual([
      'href="/me/new"',
      'href="/me/middle"',
      'href="/me/old"',
    ]);
  });

  it('얇은 책등에는 그림 폭과 다른 링크 폭을 예약하지 않는다', () => {
    const book = createTestBook({
      status: 'want_to_read',
      spine_image: '/scan.png',
      shelf_spine: { aspect: 0.05 },
      shelf_height_mm: 210,
    });
    const html = renderToStaticMarkup(
      <WishlistShelf books={[book]} bookHref={() => '/me/thin-spine'} />
    );
    expect(html).toContain('--volume-width:10.15px');
    expect(html).not.toContain('--item-width:24px');
  });

  it('표지 보기에서 완독 서재와 같은 카드를 쓰고 담은 순서로 WISH 번호를 매긴다', ({
    onTestFinished,
  }) => {
    const view = vi
      .spyOn(shelfControls, 'useShelfViewMode')
      .mockReturnValue(['feed', vi.fn()]);
    onTestFinished(() => view.mockRestore());
    const html = renderToStaticMarkup(
      <WishlistShelf books={books} bookHref={(book) => '/me/' + book.id} />
    );
    const cards = html.match(/<a [^>]*>[\s\S]*?<\/a>/g) ?? [];
    expect(cards).toHaveLength(3);
    for (const [index, id] of ['new', 'middle', 'old'].entries()) {
      expect(cards[index]).toContain('href="/me/' + id + '"');
      expect(cards[index]).toContain('>WISH<');
      expect(cards[index]).toContain('#00' + (3 - index));
      expect(cards[index]).toContain('page0127.');
    }
  });

  it.each([[], books].map((list) => [list] as const))(
    '관리자 본인 서재에서만 빙고를 표시하고 일반 회원의 위시리스트는 유지한다',
    (list) => {
      vi.stubEnv('ADMIN_EMAILS', 'Admin@example.com');
      try {
        const admin = {
          id: 'owner',
          email: 'admin@example.com',
          app_metadata: {},
          user_metadata: {},
        };
        const render = (viewer: typeof admin | null, profileId = 'owner') =>
          renderToStaticMarkup(
            <WishlistShelf
              books={list}
              bingoOwnerId={bingoOwnerId(viewer, profileId)}
              bookHref={(b) => '/me/' + b.id}
            />
          );
        expect(render(admin)).toContain('독서 빙고');
        const member = render({ ...admin, email: 'other@example.com' });
        expect(member).not.toContain('빙고');
        expect(member).toContain(
          list.length ? '정렬 기준' : '아직 읽고 싶은 책이 없어요'
        );
        expect(render(null)).not.toContain('빙고');
        expect(render(admin, 'other')).not.toContain('빙고');
        expect(
          render({ ...admin, app_metadata: { demo: true } })
        ).not.toContain('빙고');
        vi.stubEnv('ADMIN_EMAILS', '');
        expect(render(admin)).not.toContain('빙고');
      } finally {
        vi.unstubAllEnvs();
      }
    }
  );
  it('빈 목록은 안내 문구를 보여 준다', () => {
    const html = renderToStaticMarkup(
      <WishlistShelf books={[]} bookHref={(book) => book.id} />
    );
    expect(html).toContain('아직 읽고 싶은 책이 없어요');
    expect(html).not.toContain('정렬 기준');
  });

  it('내 서재의 탭은 0권부터 권수를 표시하고 방문자에게는 숨긴다', () => {
    const tabs = (count?: number) =>
      renderToStaticMarkup(
        <ViewTabs
          years={[2026]}
          selectedYear={2026}
          isAllView
          onChange={() => {}}
          wishlistCount={count}
        />
      );
    expect(tabs(0)).toMatch(/읽고 싶어요.*0권/);
    expect(tabs(1234)).toMatch(/읽고 싶어요.*1,234권/);
    expect(tabs()).not.toContain('읽고 싶어요');
  });
});
