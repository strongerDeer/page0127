import { describe, expect, it } from 'vitest';

import { TASTE_BOOKS } from '@/entities/taste-test';

import { matchCoverRow } from './matchCover';

const row = (title: string, author: string, cover = 'x.jpg') => ({
  title,
  author,
  cover_image: cover,
  provider_item_id: null,
});

describe('matchCoverRow', () => {
  it('띄어쓰기·부제가 달라도 찾고, 저자가 다르면 거른다', () => {
    const book = { title: '어린 왕자', author: '생텍쥐페리' };
    expect(
      matchCoverRow(book, [
        row('어린 왕자를 찾아서', '다른 사람'),
        row('어린왕자 (리커버)', '앙투안 드 생텍쥐페리'),
        row('어린 왕자', '앙투안 드 생텍쥐페리'),
      ])?.title
    ).toBe('어린 왕자');
  });

  it('표지가 없는 줄은 고르지 않는다', () => {
    expect(
      matchCoverRow({ title: '아몬드', author: '손원평' }, [
        { ...row('아몬드', '손원평'), cover_image: null },
      ])
    ).toBeNull();
  });

  it('문장부호는 무시한다(총 균 쇠 = 총, 균, 쇠)', () => {
    expect(
      matchCoverRow({ title: '총 균 쇠', author: '재레드 다이아몬드' }, [
        row('총, 균, 쇠', '재레드 다이아몬드'),
      ])
    ).not.toBeNull();
  });

  it('테스트 책 24권은 제목이 서로 다르다', () => {
    expect(new Set(TASTE_BOOKS.map((b) => b.title)).size).toBe(24);
  });
});
