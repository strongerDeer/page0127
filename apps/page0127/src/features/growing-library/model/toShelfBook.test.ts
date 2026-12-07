import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';
import { maskPrivateBooks } from '@/entities/book/model/maskPrivateBook';
import { SPINE_TONE_COLORS } from '@/entities/book/model/spineTone';

import {
  compareShelfOrder,
  DEFAULT_HEIGHT_MM,
  DEFAULT_THICKNESS_MM,
  PRIVATE_BOOK_COLOR,
  thicknessMm,
  toDemoShelfBook,
  toShelfBook,
} from './toShelfBook';

describe('두께', () => {
  it('실측 두께가 먼저', () => {
    expect(thicknessMm({ thickness_mm: 26, page_count: 900 })).toBe(26);
  });
  it('두께가 없으면 쪽수로 어림한다', () => {
    expect(thicknessMm({ thickness_mm: null, page_count: 300 })).toBe(17);
  });
  it('둘 다 없으면 기본값', () => {
    expect(thicknessMm({ thickness_mm: null, page_count: null })).toBe(
      DEFAULT_THICKNESS_MM
    );
  });
  it('읽을 수 있는 범위로 자른다', () => {
    expect(thicknessMm({ thickness_mm: 2, page_count: null })).toBe(8);
    expect(thicknessMm({ thickness_mm: 120, page_count: null })).toBe(60);
  });
});

describe('toShelfBook', () => {
  it('책등 그림이 있으면 그림, 없으면 책 id 로 고정한 색', () => {
    const withSpine = toShelfBook(
      createTestBook({
        id: 'a',
        spine_image: 'https://example.com/spine.jpg',
      })
    );
    expect(withSpine.art).toBe('https://example.com/spine.jpg');
    expect(withSpine.h).toBe(DEFAULT_HEIGHT_MM);

    const plain = toShelfBook(createTestBook({ id: 'b', spine_image: null }));
    expect(plain.art).toBeNull();
    expect(SPINE_TONE_COLORS).toContain(plain.color);
    // 같은 책은 언제 그려도 같은 색
    expect(toShelfBook(createTestBook({ id: 'b' })).color).toBe(plain.color);
  });

  it('가린 비공개 책은 그림 없이 같은 색 하나로만 — 무슨 책인지 드러나지 않는다', () => {
    const [masked] = maskPrivateBooks(
      [
        {
          isbn: '9788936439651',
          status: 'completed',
          read_count: 1,
          completed_date: '2026-01-01',
          completed_year: 2026,
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
      'user'
    );
    const shelf = toShelfBook(masked);
    expect(shelf.art).toBeNull();
    expect(shelf.color).toBe(PRIVATE_BOOK_COLOR);
    expect(shelf.id).not.toContain('9788936439651');
  });
});

describe('꽂는 순서', () => {
  it('먼저 다 읽은 책이 먼저 — 첫 책이 첫자리에 남는다', () => {
    const books = [
      createTestBook({ id: 'new', completed_date: '2026-12-01' }),
      createTestBook({ id: 'old', completed_date: '2025-03-02' }),
      createTestBook({
        id: 'nodate',
        completed_date: null,
        created_at: '2026-06-01T00:00:00Z',
      }),
    ];
    expect([...books].sort(compareShelfOrder).map((b) => b.id)).toEqual([
      'old',
      'nodate',
      'new',
    ]);
  });
});

describe('데모 책', () => {
  it('데모 표시와 id 접두어를 붙인다', () => {
    const demo = toDemoShelfBook({
      id: 'x',
      title: '혼모노',
      kind: 'spine',
      w: 25,
      h: 188,
      color: [170, 118, 89],
      art: 'data:image/jpeg;base64,AAA',
    });
    expect(demo).toMatchObject({
      id: 'demo-x',
      demo: true,
      color: 'rgb(170,118,89)',
    });
  });
});
