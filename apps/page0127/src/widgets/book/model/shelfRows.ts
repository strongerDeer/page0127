import { isTopRated } from '@/entities/book';
import { positive, thicknessMm } from '@/entities/book/model/shelfDimensions';
import {
  COVER_RATIO,
  DEFAULT_HEIGHT_MM,
} from '@/entities/book/model/shelfHeight';
import { spinePresentation } from '@/entities/book/model/spinePresentation';
import { shelfSpineWidthPx } from '@/entities/book/model/spineWidth';

import type { Book } from '@/entities/book';

/**
 * 책장 가상화를 위한 "단 나누기".
 *
 * 왜 필요한가: 가상화는 "몇 번째 줄이 화면에 보이나"로 그릴 것을 고른다. 그런데 책장은
 * `flex-wrap` 이라 **어느 책이 몇 번째 단에 놓일지 브라우저가 그려 봐야 안다.**
 * 그려 보지 않고 단을 알려면, 책마다 폭을 미리 어림해서 우리가 직접 단을 나눠야 한다.
 *
 * 다행히 단 높이는 CSS 에 고정돼 있다(li 249 + 간격 31 = 280px, 조밀 선반 246px).
 * 그래서 "단 나누기"만 하면 단 하나 = 가상화의 한 줄로 그대로 쓸 수 있다.
 */

/** 한 단의 반복 높이(px) — PublicBookShelf.module.css 의 background-size 와 같다 */
export const SHELF_ROW_HEIGHT = { normal: 280, compact: 246 } as const;

/** 단과 단 사이 간격(px) — 마지막 단 아래에는 없다 */
export const SHELF_ROW_GAP = { normal: 31, compact: 28 } as const;

/** .books의 가로 간격. 두 크기 모두 책등끼리 바로 맞닿는다. */
const ITEM_GAP = { normal: 0, compact: 0 } as const;

/** 누르는 칸 최소 폭(WCAG 2.5.8) — CSS 의 `.item { min-width: 24px }` */
const MIN_ITEM_PX = 24;

// 가로로 긴 특수 판형도 작은 화면에서 자르지 않고 칸 안에 맞춘다.
const MAX_COVER_WIDTH_PX = 280;

// 한 서재의 검색·정렬에 따라 같은 책의 높이가 달라지지 않도록 축척을 고정한다.
// 예시 판형 224mm가 선반 안에 들어오는 크기. 작은 판형도 제목을 읽을 수 있게 한다.
const MAX_HEIGHT_PX = { normal: 246, compact: 216 } as const;
const REFERENCE_HEIGHT_MM = 224;
type ShelfSize = Pick<
  Book,
  'is_public' | 'shelf_height_mm' | 'shelf_cover_aspect' | 'is_masked'
>;
const heightMm = (book: ShelfSize) =>
  book.is_public === false || book.is_masked
    ? DEFAULT_HEIGHT_MM
    : (positive(book.shelf_height_mm) ?? DEFAULT_HEIGHT_MM);
const coverRatio = (book: ShelfSize) =>
  book.is_public === false || book.is_masked
    ? undefined
    : positive(book.shelf_cover_aspect);

const shelfScale = (book: ShelfSize, size: Size) => {
  const height = heightMm(book);
  return Math.min(
    MAX_HEIGHT_PX[size] / REFERENCE_HEIGHT_MM,
    MAX_HEIGHT_PX[size] / height,
    MAX_COVER_WIDTH_PX / ((coverRatio(book) ?? COVER_RATIO) * height)
  );
};
export const shelfHeightPx = (book: ShelfSize, size: Size) =>
  Math.min(
    Math.round(heightMm(book) * shelfScale(book, size)),
    MAX_COVER_WIDTH_PX / (coverRatio(book) ?? COVER_RATIO)
  );

/**
 * 책등 사진의 실제 폭은 로딩 전에 모른다. 실측 범위(15~24px)보다 넓은 칸을 먼저 두고,
 * 원본 비율을 유지한 사진을 그 안에 맞춘다.
 */
const IMAGE_SPINE_PX = { normal: 28, compact: 26 } as const;

/** 북엔드가 첫 권 앞에 더하는 폭 — CSS `.bookend` 폭 64 + 오른쪽 6 + 왼쪽 12 */
export const BOOKEND_PX = 82;

/** 끝칸(도서 추가) 어림 폭 */
export const TRAILING_SLOT_PX = 60;

type Size = 'normal' | 'compact';

export const shelfSpinePresentation = (
  book: ShelfSize &
    Pick<
      Book,
      | 'spine_image'
      | 'shelf_spine'
      | 'thickness_mm'
      | 'shelf_series_thickness_mm'
    > &
    Partial<Pick<Book, 'page_count'>>
) =>
  spinePresentation(
    book.spine_image && book.is_public && !book.is_masked
      ? book.shelf_spine
      : undefined,
    heightMm(book),
    thicknessMm(book, book.shelf_series_thickness_mm)
  );

type ShelfWidthBook = ShelfSize &
  Pick<
    Book,
    | 'rating'
    | 'is_life_book'
    | 'shelf_spine'
    | 'spine_image'
    | 'thickness_mm'
    | 'shelf_series_thickness_mm'
  > &
  Partial<Pick<Book, 'page_count'>>;

/** 한 권의 그림 폭과 링크가 선반에서 차지하는 폭을 구한다. */
export const shelfItemDimensions = (
  book: ShelfWidthBook,
  size: Size,
  physicalSpines: boolean,
  naturalSpines = false
) => {
  const isCover = isTopRated(book.rating, book.is_life_book);
  if (isCover) {
    const height = shelfHeightPx(book, size);
    const aspect = coverRatio(book);
    // 부분 픽셀도 남겨 표지에 빈 띠가 생기지 않게 한다.
    const volumeWidth = aspect
      ? Math.min(
          MAX_COVER_WIDTH_PX,
          Math.max(MIN_ITEM_PX, Math.round(height * aspect * 1000) / 1000)
        )
      : Math.ceil((height * 170) / 240);
    return { volumeWidth, itemWidth: Math.max(MIN_ITEM_PX, volumeWidth) };
  }

  if (physicalSpines && book.is_public !== false && !book.is_masked) {
    const { width, binding } = shelfSpinePresentation(book);
    const px =
      book.spine_image && book.shelf_spine && !binding
        ? shelfHeightPx(book, size) * book.shelf_spine.aspect
        : width * shelfScale(book, size);
    const volumeWidth = Math.round(px * 1000) / 1000;
    // 그림의 소수 픽셀은 보존하고 링크 경계의 누적 반올림을 피한다.
    const itemWidth = naturalSpines
      ? volumeWidth
      : Math.max(MIN_ITEM_PX, Math.ceil(volumeWidth));
    return { volumeWidth, itemWidth };
  }

  // 두께를 모르는 책은 이미지·글자 책등의 기존 기본 폭을 쓴다.
  const hasSpineImage = Boolean(book.spine_image) && book.is_public !== false;
  const volumeWidth = hasSpineImage
    ? IMAGE_SPINE_PX[size]
    : Math.max(MIN_ITEM_PX, shelfSpineWidthPx(book.thickness_mm));
  return { volumeWidth, itemWidth: volumeWidth };
};

export const estimateShelfItemWidth = (
  book: ShelfWidthBook,
  size: Size = 'normal',
  physicalSpines = false,
  naturalSpines = false
) => shelfItemDimensions(book, size, physicalSpines, naturalSpines).itemWidth;

/**
 * 어림 폭으로 책들을 단에 나눈다 (앞에서부터 채우다 넘치면 다음 단).
 *
 * 쓸 수 있는 폭을 실제보다 조금 좁게 잡는다(`safety`). 어림이 틀려 실제 책이 더 넓으면
 * 한 단이 넘쳐 줄이 깨지는데, 좁게 잡으면 단 끝에 여백이 조금 남을 뿐이다.
 * 가운데 정렬이라 그 여백은 양쪽으로 나뉘어 거의 눈에 띄지 않는다.
 *
 * @returns 단마다 들어갈 항목의 순번 목록
 */
export const packShelfRows = (
  widths: number[],
  containerWidth: number,
  size: Size = 'normal',
  safety = 0.94
): number[][] => {
  const usable = Math.max(MIN_ITEM_PX, containerWidth * safety);
  const gap = ITEM_GAP[size];
  const rows: number[][] = [];
  let row: number[] = [];
  let used = 0;

  widths.forEach((width, index) => {
    const next = row.length === 0 ? width : used + gap + width;
    if (row.length > 0 && next > usable) {
      rows.push(row);
      row = [index];
      used = width;
      return;
    }
    row.push(index);
    used = next;
  });

  if (row.length > 0) rows.push(row);
  return rows;
};

/**
 * 처음에 보여 주는 단 수 — 폭에 따라 다르다(HJ 2026-11-30, A안).
 * 그 뒤는 "더 보기"를 누를 때마다 정확히 SHELF_BATCH_ITEMS 권씩 펼친다(HJ 2026-12-03).
 *
 * 왜 권수가 아니라 단인가: 40권처럼 권수로 자르면 마지막 단에 책 2권만 덩그러니 남는다.
 * 단으로 자르면 보이는 책장은 늘 꽉 찬 단으로 끝난다.
 * 3~4단 ≈ 첫 화면 + 한 화면 반 — 이미지 lazy 로딩이 미리 받는 범위(첫 화면 아래 ~1250px)와 비슷하다.
 */
export const SHELF_PAGE_ROWS = { wide: 3, narrow: 4 } as const;

/** 이 폭 미만이면 좁은 화면(폰)으로 본다 — Tailwind `sm` 과 같다 */
export const NARROW_SHELF_MAX_PX = 640;

/** 폰 책장 폭 어림 — 390px 화면에서 좌우 여백 16px 씩 뺀 값. 실제 폭을 재기 전 첫 그림에만 쓴다 */
export const NARROW_SHELF_GUESS_PX = 358;

export const shelfPageRows = (containerWidth: number): number =>
  containerWidth < NARROW_SHELF_MAX_PX
    ? SHELF_PAGE_ROWS.narrow
    : SHELF_PAGE_ROWS.wide;

/**
 * 앞에서부터 `pages` 쪽(쪽마다 shelfPageRows 단)만큼 보일 때 몇 개 항목이 보이는지.
 * 단 경계에서 자르므로 마지막 단이 반쯤 빈 채로 끝나지 않는다.
 */
export const countVisibleShelfItems = (
  widths: number[],
  containerWidth: number,
  pages: number,
  size: Size = 'normal'
): number => {
  const rows = packShelfRows(widths, containerWidth, size);
  const visibleRows = rows.slice(0, shelfPageRows(containerWidth) * pages);
  return visibleRows.reduce((sum, row) => sum + row.length, 0);
};

/**
 * "더 보기" 한 번에 더 펼치는 최대 권수(HJ 2026-12-03).
 *
 * 왜 100인가: 몇 년 치 기록을 한 번에 넣은 서재도 있다. 예전처럼 나머지를 한 번에 펼치면
 * 300권 서재는 버튼 한 번에 250권 남짓을 그린다(DOM·hydration·이미지가 한꺼번에 는다).
 * 300권이 넘으면 가상화가 맡으므로, 이 값은 그 아래 구간에서 한 번에 그리는 양의 상한이다.
 */
export const SHELF_BATCH_ITEMS = 100;

/** 남은 권수가 이 이하면 마지막 묶음으로 한 번에 펼친다(HJ 2026-12-03, 100~150권) */
export const SHELF_LAST_BATCH_MAX = 150;

/**
 * 첫 쪽(shelfPageRows 단) + "더 보기"를 `batches` 번 눌렀을 때 보이는 항목 수.
 *
 * 첫 쪽만 단 경계로 자르고(첫 화면이 꽉 찬 단으로 끝나게), 그 뒤는 누를 때마다 정확히 batchSize 권씩 더한다
 * (HJ 2026-12-03 — 단 경계로 자르면 "다음 96권", "다음 93권"처럼 숫자가 들쭉날쭉해 예측하기 어렵다).
 * 그래서 펼친 뒤 버튼 바로 위 단은 반쯤 빌 수 있다 — 다음 묶음을 펼치면 다시 채워진다.
 *
 * 남은 게 SHELF_LAST_BATCH_MAX 권 이하면 한 번에 다 펼친다(HJ 2026-12-03) —
 * 239권이 38 → 138 → 238 → "1권"처럼 꼬리만 남아 한 번 더 누르게 하지 않으려고.
 */
export const countShelfItemsAfterBatches = (
  widths: number[],
  containerWidth: number,
  batches: number,
  size: Size = 'normal',
  batchSize: number = SHELF_BATCH_ITEMS,
  lastBatchMax: number = SHELF_LAST_BATCH_MAX
): number => {
  const total = widths.length;
  let count = countVisibleShelfItems(widths, containerWidth, 1, size);
  for (let batch = 0; batch < batches && count < total; batch += 1) {
    const remaining = total - count;
    count += remaining <= lastBatchMax ? remaining : batchSize;
  }
  return count;
};
