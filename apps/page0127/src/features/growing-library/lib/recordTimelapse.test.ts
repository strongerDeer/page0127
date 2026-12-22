import { afterEach, expect, it, vi } from 'vitest';

import { recordTimelapse } from './recordTimelapse';

vi.mock('./exportSceneImage', () => ({
  sceneToImage: async () => ({ height: 1280, image: {} }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('녹화가 시작된 뒤에는 월별 서재를 다시 렌더링하지 않는다', async () => {
  vi.useFakeTimers();
  const events: (string | number)[] = [];
  const context = { drawImage: vi.fn(), globalAlpha: 1 };
  const stop = vi.fn();
  const close = vi.fn();
  const createBitmap = vi.fn()
    .mockResolvedValueOnce({ close })
    .mockRejectedValueOnce(new Error('SVG not supported'));
  vi.stubGlobal('createImageBitmap', createBitmap);
  const canvas = {
    getContext: () => context,
    captureStream: () => ({ getTracks: () => [{ stop }] }),
  };
  vi.stubGlobal('document', { createElement: () => canvas });
  vi.stubGlobal('requestAnimationFrame', (paint: FrameRequestCallback) => paint(0));
  vi.stubGlobal('MediaRecorder', class {
    static isTypeSupported() { return true; }
    mimeType = 'video/mp4';
    onstop?: () => void;
    state = 'inactive';
    start() { this.state = 'recording'; events.push('start'); }
    stop() { this.state = 'inactive'; this.onstop?.(); }
  });

  const recording = recordTimelapse({
    frames: [{ duration: 150 }, { duration: 300, transition: 120 }],
    showStep: (step) => events.push(step),
    getSvg: () => ({} as SVGSVGElement),
    filename: 'test',
  });
  await vi.advanceTimersByTimeAsync(600);
  const file = await recording;
  expect(file.name).toBe('test.mp4');
  expect(events).toEqual([0, 1, 'start']);
  expect(context.drawImage.mock.calls.length).toBeGreaterThan(10);
  expect(context.globalAlpha).toBe(1);
  expect(createBitmap).toHaveBeenCalledTimes(2);
  expect(close).toHaveBeenCalledOnce();
  expect(stop).toHaveBeenCalledOnce();
});
