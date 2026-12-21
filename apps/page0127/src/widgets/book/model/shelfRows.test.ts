import { describe, expect, it } from 'vitest';

import {
  BOOKEND_PX,
  countShelfItemsAfterBatches,
  countVisibleShelfItems,
  estimateShelfItemWidth,
  packShelfRows,
  SHELF_PAGE_ROWS,
  shelfHeightPx,
  shelfItemDimensions,
  shelfPageRows,
} from './shelfRows';

type ShelfBook = Parameters<typeof estimateShelfItemWidth>[0];

const book = (overrides: Partial<ShelfBook> = {}): ShelfBook => ({
  rating: 3,
  is_life_book: false,
  spine_image: null,
  thickness_mm: 20,
  is_public: true,
  ...overrides,
});

describe('shelfHeightPx', () => {
  it('판형에 비례하고 큰 판형은 선반 높이까지만 키운다', () => {
    const height = (mm: number) =>
      shelfHeightPx(book({ shelf_height_mm: mm }), 'normal');
    expect([176, 188, 188, 224, 297].map(height)).toEqual([
      193, 206, 206, 246, 246,
    ]);
    expect(shelfHeightPx(book({ shelf_height_mm: 188 }), 'compact')).toBe(181);
  });

  it('가린 책과 알 수 없는 판형은 기본 높이다', () => {
    const standard = shelfHeightPx(book(), 'normal');
    expect(
      shelfHeightPx(book({ is_public: false, shelf_height_mm: 176 }), 'normal')
    ).toBe(standard);
    expect(shelfHeightPx(book({ shelf_height_mm: NaN }), 'normal')).toBe(
      standard
    );
  });
});

describe('estimateShelfItemWidth', () => {
  it('5점 책은 표지 폭으로 어림한다', () => {
    expect(estimateShelfItemWidth(book({ rating: 5 }))).toBe(164);
    expect(estimateShelfItemWidth(book({ rating: 5 }), 'compact')).toBe(144);
  });

  it('일반 서재에서 사진과 글자 책등을 같은 실물 축척으로 놓는다', () => {
    const spine = 'https://x/s.jpg';
    const editions = [
      book({ thickness_mm: 20, spine_image: spine }),
      book({ thickness_mm: 30, spine_image: spine }),
      book({ thickness_mm: 15, spine_image: spine }),
      book({ thickness_mm: 12 }),
    ];
    expect(
      editions.map(
        (item) => shelfItemDimensions(item, 'compact', true).volumeWidth
      )
    ).toEqual([19.286, 28.929, 14.464, 11.571]);
    expect(
      editions.map((item) => estimateShelfItemWidth(item, 'compact', true))
    ).toEqual([24, 29, 24, 24]);
    expect(
      editions.map((item) =>
        estimateShelfItemWidth(item, 'compact', true, true)
      )
    ).toEqual([19.286, 28.929, 14.464, 11.571]);
    expect(
      shelfItemDimensions(
        book({ spine_image: spine, thickness_mm: null }),
        'compact',
        true
      ).volumeWidth
    ).toBe(19.286);
    expect(
      shelfItemDimensions(book({ thickness_mm: null }), 'compact', true)
        .volumeWidth
    ).toBe(19.286);
    expect(
      estimateShelfItemWidth(
        book({ is_public: false, thickness_mm: 12 }),
        'compact',
        true
      )
    ).toBe(24);
    expect(
      estimateShelfItemWidth(
        book({ rating: 5, thickness_mm: 12 }),
        'compact',
        true
      )
    ).toBe(144);
  });

  it('책등 이미지가 있으면 이미지 폭(넓은 쪽)으로 어림한다', () => {
    const spine = book({ spine_image: 'https://x/s.jpg' });
    expect(estimateShelfItemWidth(spine)).toBe(28);
    expect(estimateShelfItemWidth(spine, 'compact')).toBe(26);
  });

  it('글자 책등은 두께로 폭을 정하고, 누르는 칸 24px 아래로는 줄이지 않는다', () => {
    expect(estimateShelfItemWidth(book({ thickness_mm: 20 }))).toBe(24);
    expect(estimateShelfItemWidth(book({ thickness_mm: 45 }))).toBe(36);
    expect(
      estimateShelfItemWidth(book({ thickness_mm: 1 }))
    ).toBeGreaterThanOrEqual(24);
  });

  it('비공개 책(북커버)은 책등 이미지가 있어도 두께 폭이다', () => {
    expect(
      estimateShelfItemWidth(
        book({ spine_image: 'https://x/s.jpg', is_public: false })
      )
    ).toBe(24);
  });
});

describe('packShelfRows', () => {
  it('북엔드와 같은 칸인 얇은 책등도 링크 폭으로 단을 나눈다', () => {
    const width = estimateShelfItemWidth(
      book({ thickness_mm: 12 }),
      'compact',
      true
    );
    expect(
      packShelfRows([BOOKEND_PX + width, width, width], 125, 'compact', 1)
    ).toEqual([[0], [1, 2]]);
  });

  it('넘치기 직전까지 한 단에 채우고 다음 단으로 넘긴다', () => {
    // 쓸 수 있는 폭 100 (safety 1) → 40+40 / 40+40 / 40
    expect(packShelfRows([40, 40, 40, 40, 40], 100, 'normal', 1)).toEqual([
      [0, 1],
      [2, 3],
      [4],
    ]);
  });

  it('안전 여유만큼 좁게 잡아서, 딱 맞는 줄도 넘기지 않는다', () => {
    // 100 × 0.94 = 94 → 50+50 은 넘침
    expect(packShelfRows([50, 50], 100)).toEqual([[0], [1]]);
  });

  it('한 권이 단보다 넓어도 빈 단을 만들지 않는다', () => {
    expect(packShelfRows([500, 10], 100, 'normal', 1)).toEqual([[0], [1]]);
  });

  it('두 크기 모두 책 사이에 추가 간격 없이 배치한다', () => {
    expect(packShelfRows([50, 50], 100, 'compact', 1)).toEqual([[0, 1]]);
    expect(packShelfRows([50, 50], 100, 'normal', 1)).toEqual([[0, 1]]);
  });

  it('책이 없으면 단도 없다', () => {
    expect(packShelfRows([], 1000)).toEqual([]);
  });
});

describe('countVisibleShelfItems', () => {
  it('넓은 화면은 3단, 단 경계에서 자른다', () => {
    // 100px 책 25권, 폭 1000 → 쓸 수 있는 폭 940 → 단마다 9권
    const widths = Array.from({ length: 25 }, () => 100);
    expect(countVisibleShelfItems(widths, 1000, 1)).toBe(25);
    expect(countVisibleShelfItems(widths.slice(0, 20), 1000, 1)).toBe(20);
    const many = Array.from({ length: 60 }, () => 100);
    expect(countVisibleShelfItems(many, 1000, 1)).toBe(27);
    expect(countVisibleShelfItems(many, 1000, 2)).toBe(54);
  });

  it('좁은 화면은 4단', () => {
    // 폭 358 → 쓸 수 있는 폭 336.5 → 100px 책 3권씩
    const widths = Array.from({ length: 30 }, () => 100);
    expect(countVisibleShelfItems(widths, 358, 1)).toBe(12);
    expect(shelfPageRows(358)).toBe(SHELF_PAGE_ROWS.narrow);
    expect(shelfPageRows(1100)).toBe(SHELF_PAGE_ROWS.wide);
  });
});

describe('countShelfItemsAfterBatches — 더 보기 정확히 100권씩(HJ 2026-12-03)', () => {
  // 100px 책, 폭 1000 → 단마다 9권. 첫 쪽 3단 = 27권
  const widths = Array.from({ length: 300 }, () => 100);

  it('누르기 전에는 첫 쪽(3단)만', () => {
    expect(countShelfItemsAfterBatches(widths, 1000, 0)).toBe(27);
  });

  it('한 번 누를 때마다 정확히 100권씩 더한다', () => {
    expect(countShelfItemsAfterBatches(widths, 1000, 1)).toBe(127);
    expect(countShelfItemsAfterBatches(widths, 1000, 2)).toBe(227);
  });

  it('남은 게 150권 이하면 한 번에 다 펼친다', () => {
    // 300권: 27 → 127 → (남은 173) 227 → (남은 73) 300
    expect(countShelfItemsAfterBatches(widths, 1000, 3)).toBe(300);
    expect(countShelfItemsAfterBatches(widths, 1000, 10)).toBe(300);
    // 228권: 27 → 127 → (남은 101) 228 — "1권"만 남기지 않는다
    expect(countShelfItemsAfterBatches(widths.slice(0, 228), 1000, 1)).toBe(
      127
    );
    expect(countShelfItemsAfterBatches(widths.slice(0, 228), 1000, 2)).toBe(
      228
    );
    // 177권: 27 → (남은 150) 177
    expect(countShelfItemsAfterBatches(widths.slice(0, 177), 1000, 1)).toBe(
      177
    );
  });
});

describe('선반 안에서 같은 축척을 사용한다', () => {
  it.each([90, 176, 188, 224, 297])(
    '%i mm의 책등과 표지 비율을 유지한다',
    (mm) => {
      const spine = book({
        shelf_height_mm: mm,
        thickness_mm: 16,
        shelf_cover_aspect: 0.7,
      });
      const height = shelfHeightPx(spine, 'compact');
      expect(
        shelfItemDimensions(spine, 'compact', true).volumeWidth / height
      ).toBeCloseTo(16 / mm, 2);
      expect(
        estimateShelfItemWidth({ ...spine, rating: 5 }, 'compact', true) /
          height
      ).toBeCloseTo(0.7, 3);
    }
  );
  it('가로로 긴 판형의 높이도 줄인다', () => {
    const wide = book({
      shelf_height_mm: 210,
      shelf_cover_aspect: 2,
      rating: 5,
    });
    expect(shelfHeightPx(wide, 'compact')).toBe(140);
    expect(estimateShelfItemWidth(wide, 'compact', true)).toBe(280);
  });
});

it('이미지가 로딩되기 전에 사진 비율 또는 배경을 포함한 폭을 확정한다', () => {
  const photo = book({
    spine_image: 's.jpg',
    shelf_height_mm: 188,
    shelf_spine: { aspect: 0.07 },
  });
  expect(shelfItemDimensions(photo, 'compact', true).volumeWidth).toBeCloseTo(
    181 * 0.07
  );
  expect(
    shelfItemDimensions(
      { ...photo, shelf_spine: { aspect: 0.07, sides: { color: '#333' } } },
      'compact',
      true
    ).volumeWidth
  ).toBeCloseTo((20 * 216) / 224);
});
