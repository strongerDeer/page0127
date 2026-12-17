import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { getShelfCoverAspects } from './getShelfCoverAspects';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

function pngHeader(width: number, height: number) {
  const header = new Uint8Array(24);
  header.set([0x89, 0x50, 0x4e, 0x47]);
  const view = new DataView(header.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return new Response(header, {
    status: 206,
    headers: { 'Content-Type': 'image/png' },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('일반 서재 앞표지 원본 비율', () => {
  it('공개 앞표지의 표시용 이미지만 받아 같은 주소를 한 번 조회한다', async () => {
    const fetch = vi.fn().mockResolvedValue(pngHeader(246, 400));
    vi.stubGlobal('fetch', fetch);
    const book = createTestBook({
      cover_image: 'https://image.yes24.com/goods/123/XL',
      rating: 5,
      is_public: true,
    });
    const result = await getShelfCoverAspects([
      { ...book, id: 'first' },
      { ...book, id: 'repeat' },
      { ...book, id: 'masked', is_masked: true },
      { ...book, id: 'spine', rating: 4 },
      { ...book, id: 'private', is_public: false },
      {
        ...book,
        id: 'other',
        cover_image: 'https://external.invalid/cover.png',
      },
    ]);

    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      'https://image.yes24.com/goods/123/L',
      expect.objectContaining({
        headers: { Range: 'bytes=0-32767' },
        redirect: 'error',
      })
    );
    expect(result).toEqual(
      new Map([
        ['first', 246 / 400],
        ['repeat', 246 / 400],
      ])
    );
  });

  it('공급자 오류와 지원하지 않는 파일은 판형 대체값을 쓰도록 남겨둔다', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockRejectedValueOnce(new Error('CDN timeout'))
        .mockResolvedValueOnce(new Response('not an image'))
    );
    const book = createTestBook({ rating: 5, is_public: true });
    const result = await getShelfCoverAspects([
      {
        ...book,
        id: 'failed',
        cover_image: 'https://image.yes24.com/goods/123/L',
      },
      {
        ...book,
        id: 'other-type',
        cover_image: 'https://image.yes24.com/goods/456/L',
      },
    ]);
    expect(result.size).toBe(0);
  });
});
