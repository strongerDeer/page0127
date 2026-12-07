import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  resolveShareImageUrl,
  takeWarmedShareImage,
  warmShareImage,
} from './warmShareImage';

afterEach(() => vi.restoreAllMocks());

const mockFetch = (init: ResponseInit = {}) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response('png', init));

/** 마이크로태스크(catch 등)가 돌 시간을 준다 */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('warmShareImage', () => {
  it('한 번만 요청하고, 꺼낸 요청을 이어받는다', async () => {
    const fetchSpy = mockFetch();
    warmShareImage({ imagePath: '/a/story-image' });
    warmShareImage({ imagePath: '/a/story-image' });
    await flush();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const blob = await takeWarmedShareImage('/a/story-image');
    expect(await blob?.text()).toBe('png');
  });

  it('꺼낸 뒤엔 비어 있다 — 다음에 열면 새로 받는다', async () => {
    mockFetch();
    warmShareImage({ imagePath: '/b/story-image' });
    await takeWarmedShareImage('/b/story-image');
    expect(takeWarmedShareImage('/b/story-image')).toBeNull();
  });

  it('실패한 미리 받기는 버린다', async () => {
    mockFetch({ status: 500 });
    warmShareImage({ imagePath: '/c/story-image' });
    await flush();
    await flush();
    expect(takeWarmedShareImage('/c/story-image')).toBeNull();
  });
});

describe('resolveShareImageUrl', () => {
  it('versionPath 가 없으면 그대로', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    expect(await resolveShareImageUrl({ imagePath: '/u/story-image' })).toBe(
      '/u/story-image'
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('받은 버전을 ?v= 로 붙인다', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ v: 'abc123' })
    );
    expect(
      await resolveShareImageUrl({
        imagePath: '/u/story-image',
        versionPath: '/u/story-image/version',
      })
    ).toBe('/u/story-image?v=abc123');
  });

  it('버전을 못 받으면 v 없이 — 그림은 그대로 받는다', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ v: null }, { status: 500 })
    );
    const source = {
      imagePath: '/u/story-image',
      versionPath: '/u/story-image/version',
    };
    expect(await resolveShareImageUrl(source)).toBe('/u/story-image');

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    expect(await resolveShareImageUrl(source)).toBe('/u/story-image');
  });
});
