import { afterEach, expect, it, vi } from 'vitest';

import { analyzeShelfImage } from './useShelfImage';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('서버 제한 시간을 넘겨 도착한 표지의 바탕을 읽고 분석 중 요청을 공유한다', async () => {
  vi.useFakeTimers();
  const data = new Uint8ClampedArray(64 * 100 * 4);
  for (let i = 0; i < data.length; i += 4) data.set([14, 52, 165, 255], i);
  const context = {
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    getImageData: () => ({ data }),
  };
  vi.stubGlobal('document', {
    createElement: () => ({ getContext: () => context }),
  });
  const requests: string[] = [];
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 64;
      naturalHeight = 100;
      onload?: () => void;
      set src(url: string) {
        requests.push(url);
        setTimeout(() => this.onload?.(), 900);
      }
    }
  );
  const url = 'https://image.yes24.com/goods/123456/M';
  const first = analyzeShelfImage(url, 'cover');
  expect(analyzeShelfImage(url, 'cover')).toBe(first);
  await vi.advanceTimersByTimeAsync(500);
  expect(context.drawImage).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(400);
  expect(await first).toBe('#0e34a5');
  expect(requests).toEqual([url]);
  expect(
    await analyzeShelfImage('https://example.org/cover.jpg', 'cover')
  ).toBeNull();
  expect(requests).toHaveLength(1);
});

it('불러오지 못한 표지는 다음 진입을 위해 실패 캐시를 남기지 않는다', async () => {
  let count = 0;
  vi.stubGlobal(
    'Image',
    class {
      onerror?: () => void;
      set src(_url: string) {
        count++;
        this.onerror?.();
      }
    }
  );
  const url = 'https://image.yes24.com/goods/345678/M';
  expect(await analyzeShelfImage(url, 'cover')).toBeNull();
  expect(await analyzeShelfImage(url, 'cover')).toBeNull();
  expect(count).toBe(2);
});
