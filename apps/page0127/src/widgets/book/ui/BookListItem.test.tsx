import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { BookListItem } from './BookListItem';

/**
 * 카드 데드클릭(2026-12-11 Clarity /books/all?q=어린왕자) — 저자 줄·카드 여백이
 * 눌릴 것처럼 보이는데(cursor 포인터·카드 모양) 링크가 아니었다.
 * 제목 링크를 ::after 로 카드 전체에 펼치는 stretched link 로 고쳤다.
 * 그 약속(제목 링크 표식·카드 기준점·표지/북마크 위로 올림)을 마크업으로 잠근다.
 * (실제 클릭 영역은 CSS 라 jsdom 으로 못 재므로 브라우저로 따로 확인한다)
 */
const book = createTestBook({ id: 'b1', title: '어린 왕자' });

const html = renderToStaticMarkup(
  <BookListItem
    book={book}
    bookmark={<button type='button'>읽고 싶어요</button>}
  />
);

describe('BookListItem 카드 전체 링크', () => {
  it('제목 링크가 stretched link 표식(titleLink)을 가진다', () => {
    expect(html).toMatch(/<h2[^>]*><a[^>]*class="[^"]*titleLink[^"]*"/);
  });

  it('북마크 버튼 영역은 제목 링크 위로 올라가는 클래스를 가진다', () => {
    expect(html).toMatch(/class="[^"]*wishlistAction[^"]*"[^>]*><button/);
  });

  it('표지 링크도 제목 링크 위로 올라가는 클래스(coverLink)를 가진다', () => {
    expect(html).toMatch(/<a[^>]*class="[^"]*coverLink[^"]*"/);
  });
});
