import { describe, expect, it } from 'vitest';

import { editionDimensions, thicknessMm } from './shelfDimensions';

describe('판본별 표시 치수', () => {
  it.each([
    ['9791136298201', 128, 188],
    ['9791136299505', 124, 176],
  ])('ISBN %s의 확인한 형식을 복원한다', (isbn, w, h) => {
    expect(editionDimensions(isbn)).toEqual({
      width_mm: w,
      height_mm: h,
      thickness_mm: 20,
    });
  });
  it('파우스트 단권본의 누락된 치수만 보완한다', () => {
    expect(editionDimensions('9788932404363')).toEqual({
      width_mm: 128,
      height_mm: 188,
      thickness_mm: 40,
    });
  });
  it('운영 카탈로그 치수가 우선한다', () => {
    const data = { width_mm: 149, height_mm: 189, thickness_mm: 15 };
    expect(editionDimensions('9791136299505', data)).toEqual(data);
  });
  it.each(['9791168944466', '9791168944602'])(
    '나루토 단권 %s의 시리즈 추정치는 실측과 분리한다',
    (isbn) => {
      const size = editionDimensions(isbn);
      expect(size?.thickness_mm).toBeNull();
      expect(
        thicknessMm(
          { thickness_mm: null, page_count: 200 },
          size?.seriesThickness
        )
      ).toBe(20);
      expect(
        editionDimensions(isbn, {
          width_mm: 128,
          height_mm: 188,
          thickness_mm: null,
        })?.seriesThickness
      ).toBeUndefined();
    }
  );
  it('쪽수가 유효하지 않으면 기본 두께를 쓴다', () => {
    for (const page_count of [0, -1, Infinity, NaN, 99999, 4.7])
      expect(thicknessMm({ thickness_mm: null, page_count })).toBe(20);
  });
});

it('피로사회는 충돌하는 구판 치수만 보정하고 다른 기록과 두께는 유지한다', () => {
  const size = { width_mm: 153, height_mm: 224, thickness_mm: 20 };
  expect(editionDimensions('9788932022888', size)).toEqual({
    ...size,
    width_mm: 125,
    height_mm: 200,
  });
  expect(editionDimensions('other', size)).toEqual(size);
  expect(
    editionDimensions('9788932022888', { ...size, height_mm: 210 })?.height_mm
  ).toBe(210);
});

it('민음사 전집의 1mm 차이만 표시 높이를 맞추고 다른 판형은 유지한다', () => {
  const old = editionDimensions('9788937462788');
  expect(old).toMatchObject({
    height_mm: 224,
    seriesHeight: 225,
    thickness_mm: 20,
  });
  expect(editionDimensions('9788937460777')).toMatchObject({
    seriesHeight: 225,
    thickness_mm: 30,
  });
  const other = { height_mm: 190, width_mm: 120, thickness_mm: 12 };
  expect(editionDimensions('9788937462788', other)).toEqual(other);
  expect(editionDimensions('9788937469999')).toBeUndefined();
});

it.each(['9788937460463', '9788937460586', '9788937461606', '9788937460340'])(
  '제목과 저자가 다른 전집 %s도 표시 높이를 공유한다',
  (isbn) => {
    const missing = { height_mm: null, width_mm: null, thickness_mm: null };
    expect(editionDimensions(isbn, missing)).toEqual({
      ...missing,
      seriesHeight: 225,
    });
    expect(editionDimensions(isbn, { ...missing, height_mm: 190 })).toEqual({
      ...missing,
      height_mm: 190,
    });
    expect(editionDimensions(isbn, { ...missing, width_mm: 156 })).toEqual({
      ...missing,
      width_mm: 156,
    });
  }
);
