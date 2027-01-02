import { encode as encodePng } from 'fast-png';
import { encode } from 'jpeg-js';
import { afterEach, expect, it, vi } from 'vitest';

import { createTestBook } from '../model/createTestBook';
import { bindingForSlot, spinePresentation } from '../model/spinePresentation';
import {
  analyzeShelfSpine,
  analyzeSpine,
  coverSpineColor,
} from './analyzeSpine';
import { prepareShelfSpines, warmSpineProfile } from './prepareShelfSpines';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  unstable_cache: (f: unknown) => f,
  revalidateTag: vi.fn(),
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const jpeg = (
  fill: (x: number, y: number) => number,
  width = 20,
  height = 200
) => {
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      data.fill(fill(x, y), i, i + 3);
      data[i + 3] = 255;
    }
  return encode({ width, height, data }, 95).data;
};
const bands = () =>
  jpeg((x, y) => (x === 10 && y > 20 ? 113 : y < 144 ? 32 : 208));
it('위가 단색인 사진과 양옆이 두 색인 사진의 빈 곳만 채운다', () => {
  const p = analyzeSpine(bands())!;
  expect(p.aspect).toBe(0.1);
  expect(p.sides?.split).toBeCloseTo(0.72);
  expect(spinePresentation(p, 200, 32)).toEqual({
    width: 32,
    binding: p.sides,
  });
  // 폭이 좁아도 윗면을 덧붙여 인쇄면을 줄이지 않는다.
  expect(spinePresentation(p, 200, 18)).toEqual({ width: 20 });
  expect(bindingForSlot(p, 18, 200)).toEqual({ color: p.top });
  expect(spinePresentation(p, 200, 45)).toEqual({ width: 20 });
  expect(spinePresentation(p, 200, 10)).toEqual({ width: 20 });
});
it('인쇄가 가장자리에 닿으면 원본 폭을 사용하고 대체 이미지는 무시한다', () => {
  const p = analyzeSpine(jpeg((x, y) => ((x + y) % 2 ? 20 : 240)))!;
  expect(p).toEqual({ aspect: 0.1 });
  expect(spinePresentation(p, 188, 30).width).toBeCloseTo(18.8);
  expect(analyzeSpine(jpeg(() => 220, 140))).toBeNull();
  expect(analyzeSpine(new Uint8Array(16))).toBeNull();
  expect(spinePresentation(undefined, 200, 15)).toEqual({ width: 15 });
});
const photo = () =>
  createTestBook({
    is_public: true,
    spine_image: 'https://image.yes24.com/goods/123/SIDE/L',
  });
it('공개 사진만 주소별 한 번 분석한다', async () => {
  const request = vi.fn(
    async () =>
      new Response(new Uint8Array(bands()), {
        headers: { 'content-type': 'image/jpeg' },
      })
  );
  vi.stubGlobal('fetch', request);
  const list = [
    photo(),
    photo(),
    { ...photo(), is_masked: true },
    { ...photo(), is_public: false },
    { ...photo(), spine_image: 'https://example.test/book.jpg' },
  ];
  await prepareShelfSpines(list);
  expect(request).toHaveBeenCalledTimes(1);
  const again = photo();
  await prepareShelfSpines([again]);
  expect(again.shelf_spine).toEqual(list[0].shelf_spine);
  expect(request).toHaveBeenCalledTimes(1);
  expect(list.map((b) => b.shelf_spine?.aspect)).toEqual([
    0.1,
    0.1,
    undefined,
    undefined,
    undefined,
  ]);
});
it('늦게 받은 결과는 이미 결정된 칸을 바꾸지 않는다', async () => {
  vi.useFakeTimers();
  const body = new Uint8Array(bands());
  vi.stubGlobal(
    'fetch',
    () =>
      new Promise((resolve) =>
        setTimeout(
          () =>
            resolve(
              new Response(body, { headers: { 'content-type': 'image/jpeg' } })
            ),
          750
        )
      )
  );
  const b = photo();
  b.spine_image = 'https://image.yes24.com/goods/124/SIDE/L';
  const task = prepareShelfSpines([b]);
  await vi.advanceTimersByTimeAsync(500);
  await task;
  await vi.advanceTimersByTimeAsync(500);
  expect(b.shelf_spine).toBeUndefined();
});

it('책등이 없거나 대체 그림인 새 공개 책은 표지 대표색을 가져온다', async () => {
  const cover_image = 'https://image.yes24.com/goods/567/XL';
  const b = createTestBook({ cover_image });
  const bad = {
    ...photo(),
    spine_image: 'https://image.yes24.com/goods/125/SIDE/L',
    cover_image,
  };
  const masked = { ...b, is_masked: true };
  const request = vi.fn(
    async (_url: string) =>
      new Response(new Uint8Array(jpeg((x) => (x < 65 ? 32 : 220), 100)), {
        headers: { 'content-type': 'image/jpeg' },
      })
  );
  vi.stubGlobal('fetch', request);
  await prepareShelfSpines([b, bad, masked]);
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls.map(([url]) => url)).toContain(
    'https://image.yes24.com/goods/567/M'
  );
  expect(b.shelf_spine_color).toMatch(/^#2[0-2]2[0-2]2[0-2]$/);
  expect(bad.shelf_spine_color).toBe(b.shelf_spine_color);
  expect(masked.shelf_spine_color).toBeUndefined();
});

it('PNG 표지와 책등의 바탕색도 읽는다', () => {
  const solid = (width: number) =>
    encodePng({
      width,
      height: 100,
      channels: 3,
      data: new Uint8Array(width * 100 * 3).fill(165),
    });
  expect(coverSpineColor(solid(65))).toEqual('#a5a5a5');
  expect(analyzeSpine(solid(10))?.sides?.color).toEqual('#a5a5a5');
});

it('늦은 분석은 칸 크기를 유지하고 위·옆의 빈 영역에만 적용한다', () => {
  const p = analyzeSpine(bands())!;
  expect(bindingForSlot(p, 19, 200)).toEqual({ color: p.top });
  expect(bindingForSlot(p, 32, 200)).toEqual(p.sides);
  expect(bindingForSlot({ aspect: 0.1 }, 32, 200)).toBeUndefined();
  expect(bindingForSlot(p, 20, 200)).toBeUndefined();
});
it('국내판 나루토 37권만 누락 이미지를 채우고 개인 기록과 다른 판본은 보존한다', async () => {
  const book = createTestBook({
    isbn: '9791136298201',
    provider_item_id: '2664950',
  });
  const saved = '/other.jpg';
  const list = [
    book,
    { ...book, isbn: '9791168944695' },
    { ...book, is_masked: true },
    { ...book, is_public: false },
    { ...book, spine_image: saved },
  ];
  await prepareShelfSpines(list);
  expect(list.map((b) => b.spine_image)).toEqual([
    '/images/book-spines/naruto-37.png',
    null,
    null,
    null,
    saved,
  ]);
  expect(book.shelf_spine?.aspect).toBe(27 / 400);
});

it('민음사 책등은 분석을 기다리지 않고 사진 비율 그대로 배치한다', async () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  const b = createTestBook({
    spine_image: 'https://image.yes24.com/goods/176787/SIDE/XL',
  });
  await prepareShelfSpines([b]);
  expect(request).not.toHaveBeenCalled();
  expect(spinePresentation(b.shelf_spine, 225, 20).width).toBeCloseTo(
    (225 * 19) / 400
  );
});

it('공용 사진은 대규모 첫 조회에도 원본 비율을 알고, 새 주소에는 옛 비율을 쓰지 않는다', async () => {
  const request = vi.fn(
    async () =>
      new Response(new Uint8Array(bands()), {
        headers: { 'content-type': 'image/jpeg' },
      })
  );
  vi.stubGlobal('fetch', request);
  const list = Array.from({ length: 100 }, () =>
    createTestBook({
      spine_image: 'https://image.yes24.com/goods/176913261/SIDE/XL',
    })
  );
  await prepareShelfSpines(list);
  expect(list.every((b) => b.shelf_spine?.aspect === 37 / 400)).toBe(true);
  expect(request).not.toHaveBeenCalled();
  list[0].spine_image = 'https://image.yes24.com/goods/126/SIDE/XL';
  await prepareShelfSpines(list);
  expect(request).toHaveBeenCalledTimes(1);
  expect(list[0].shelf_spine?.aspect).toBe(0.1);
});
it('등록한 공개 사진을 준비하고 교체 시 해당 주소만 무효화한다', async () => {
  const { revalidateTag } = await import('next/cache');
  const request = vi.fn(
    async () =>
      new Response(new Uint8Array(bands()), {
        headers: { 'content-type': 'image/jpeg' },
      })
  );
  vi.stubGlobal('fetch', request);
  await warmSpineProfile({ ...photo(), is_public: false }, true);
  await warmSpineProfile(
    { ...photo(), spine_image: 'https://example.test/other.jpg' },
    true
  );
  await warmSpineProfile(photo());
  await warmSpineProfile(photo(), true);
  expect(request).toHaveBeenCalledTimes(2);
  expect(revalidateTag).toHaveBeenCalledTimes(1);
});
it('빛이 다른 양쪽을 따로 보고 경계가 있는 바탕만 확장한다', () => {
  const profile = analyzeSpine(
    jpeg((x, y) => (y < 130 ? (x < 10 ? 30 : 100) : 200))
  )!;
  expect(profile.sides?.split).toBeCloseTo(0.65, 1);
  expect(spinePresentation(profile, 200, 24).binding).toBeTruthy();
});

it('새로 올린 WebP 책등도 등록된 주소 목록 없이 원본 비율을 얻는다', async () => {
  // 20 × 200 단색 무손실 WebP
  const bytes = Buffer.from(
    'UklGRiQAAABXRUJQVlA4TBcAAAAvE8AxAAfQ115Upv8BICH8ny9F9D+1AgA=',
    'base64'
  );
  expect((await analyzeShelfSpine(bytes))?.aspect).toBe(0.1);
});
it('새 민음사 전집 책등은 단색이어도 양옆에 여백을 만들지 않는다', async () => {
  vi.stubGlobal(
    'fetch',
    async () =>
      new Response(new Uint8Array(bands()), {
        headers: { 'content-type': 'image/jpeg' },
      })
  );
  const book = { ...photo(), isbn: '9788937460777' };
  await prepareShelfSpines([book]);
  expect(book.shelf_spine).toEqual({ aspect: 0.1 });
});
