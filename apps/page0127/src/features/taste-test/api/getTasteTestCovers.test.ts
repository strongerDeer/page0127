import { describe, expect, it } from 'vitest';

import { TASTE_BOOK_ISBNS } from '@/entities/taste-test';

import { HOME_SHELF_PICK_ISBNS } from '@/features/shelf-preview/config/picks';

describe('테스트 책 표지', () => {
  it('책 문항의 책은 모두 홈 3권 고르기 24권 안에 있다(표지가 운영 DB 에 있고 캐시도 같이 쓴다)', () => {
    expect(new Set(TASTE_BOOK_ISBNS).size).toBe(12);
    TASTE_BOOK_ISBNS.forEach((isbn) =>
      expect(HOME_SHELF_PICK_ISBNS).toContain(isbn)
    );
  });
});
