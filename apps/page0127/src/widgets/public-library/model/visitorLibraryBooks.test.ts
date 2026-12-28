import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';
import { maskPrivateBooks } from '@/entities/book/model/maskPrivateBook';

import {
  packVisitorLibraryBooks,
  unpackVisitorLibraryBooks,
} from './visitorLibraryBooks';

describe('방문자 서재 책 데이터', () => {
  it('화면과 검색에 필요한 값 및 이미지 주소를 둔 채 공통 경로를 한 번만 보낸다', () => {
    const storage =
      'https://example.test/storage/v1/object/public/book-covers/';
    const book = createTestBook({
      user_id: 'reader',
      author: '저자',
      category: '국내도서 > 소설',
      status: 'completed',
      completed_year: 2025,
      rating: 5,
      shelf_height_mm: 188,
      shelf_cover_aspect: 246 / 400,
      cover_image: storage + 'id/cover.jpg',
      spine_image: storage + 'id/spine.jpg',
      provider_item_id: '123',
      one_line_review: '완독 기록',
    });
    const olderBook = createTestBook({
      id: 'old',
      user_id: 'reader',
      cover_image: 'https://legacy.test/image.png',
      spine_image: null,
    });
    const packed = packVisitorLibraryBooks([book, olderBook]);
    const result = unpackVisitorLibraryBooks(
      JSON.parse(JSON.stringify(packed)),
      'reader'
    );

    expect(packed.imageDirectories).toEqual([storage]);
    expect(result[0]).toMatchObject({
      id: book.id,
      user_id: book.user_id,
      title: book.title,
      author: book.author,
      category: book.category,
      completed_year: book.completed_year,
      rating: book.rating,
      shelf_height_mm: 188,
      cover_image: book.cover_image,
      spine_image: book.spine_image,
      provider_item_id: book.provider_item_id,
      one_line_review: book.one_line_review,
    });
    expect(result[1]).toMatchObject({
      id: olderBook.id,
      cover_image: olderBook.cover_image,
      spine_image: null,
    });
  });

  it('가린 책은 직렬화 후에도 제목과 상세 주소를 복원할 수 없다', () => {
    const books = maskPrivateBooks(
      [
        {
          isbn: 'secret-isbn',
          status: 'completed',
          read_count: 2,
          completed_date: null,
          completed_year: 2024,
          created_at: '2024-01-01T00:00:00Z',
        },
      ],
      'reader'
    );
    const packed = packVisitorLibraryBooks(books);
    expect(JSON.stringify(packed)).not.toContain('secret-isbn');
    expect(unpackVisitorLibraryBooks(packed, 'reader')[0]).toMatchObject({
      id: 'private-0',
      isbn: 'private-0',
      title: '비공개 도서',
      is_masked: true,
      is_public: false,
      rating: null,
      cover_image: null,
      completed_year: 2024,
      read_count: 2,
    });
  });
});

it('방문자에게는 공개 도서의 시리즈 정보만 전달한다', () => {
  const catalog_series = {
    series_name: '검증 전집',
    series_publisher: '검증 출판사',
    series_volume: 2,
    series_provider_id: 1,
  };
  const publicBook = createTestBook({ catalog_series, is_public: true });
  const masked = createTestBook({
    catalog_series: { ...catalog_series, series_name: '가린 시리즈' },
    is_masked: true,
  });
  const privateBook = createTestBook({
    catalog_series: { ...catalog_series, series_name: '비공개 시리즈' },
    is_public: false,
  });
  const packed = JSON.stringify(
    packVisitorLibraryBooks([publicBook, masked, privateBook])
  );
  expect(packed).not.toContain('가린 시리즈');
  expect(packed).not.toContain('비공개 시리즈');
  expect(
    unpackVisitorLibraryBooks(JSON.parse(packed), 'reader')[0].catalog_series
  ).toEqual(catalog_series);
});

it('공개 사진의 표시 정보만 방문자에게 넘긴다', () => {
  const book = createTestBook({
    is_public: true,
    shelf_spine_color: '#112233',
    shelf_spine: { aspect: 0.08, top: '#554433' },
  });
  const packed = packVisitorLibraryBooks([
    book,
    { ...book, is_masked: true },
    { ...book, is_public: false },
  ]);
  expect(
    unpackVisitorLibraryBooks(JSON.parse(JSON.stringify(packed)), 'reader').map(
      (b) => b.shelf_spine
    )
  ).toEqual([book.shelf_spine, undefined, undefined]);
  expect(
    unpackVisitorLibraryBooks(JSON.parse(JSON.stringify(packed)), 'reader').map(
      (b) => b.shelf_spine_color
    )
  ).toEqual(['#112233', undefined, undefined]);
});

it('공개 책만 출판사로 검색할 수 있고 가린 책은 출판사도 전송하지 않는다', () => {
  const b = createTestBook({ publisher: '문학동네' });
  const packed = packVisitorLibraryBooks([
    b,
    { ...b, is_masked: true, publisher: '가림' },
    { ...b, is_public: false, publisher: '비밀' },
  ]);
  expect(JSON.stringify(packed)).not.toMatch(/가림|비밀/);
  expect(
    unpackVisitorLibraryBooks(packed, 'guest').map((b) => b.publisher)
  ).toEqual(['문학동네', null, null]);
});
