import {
  type ImageCache,
  sceneToImage,
} from './exportSceneImage';

import type { TimelapseFrame } from '../model/timelapse';

/**
 * 1년 돌려보기 영상 — 달마다 장면을 한 장씩 그려 canvas 에 올리고, canvas 를 그대로 녹화한다.
 *
 * MediaRecorder 는 "canvas 에 지금 보이는 것"을 초당 30장 찍는다. 그래서 한 달 그림을 그린 뒤
 * 지정된 시간 동안 같은 장면을 그린다. 결산 전환에서는 12월 장면 위에 밤을 서서히 그린다.
 * MP4를 저장할 때는 코덱을 지정한다. 일부 Chromium은 MP4 기본값으로 VP9을 쓰며
 * 그 조합은 Safari나 QuickTime에서 열리지 않을 수 있다.
 */
const pickMimeType = () =>
  ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(
    (type) => MediaRecorder.isTypeSupported(type)
  ) ?? '';

const nextPaint = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  );

const FPS = 30;

const holdFrame = (paint: (elapsed: number) => void, ms: number) =>
  new Promise<void>((resolve) => {
    const start = performance.now();
    // captureStream only emits when the canvas is painted. Keep the last scene
    // in the video for its whole hold time so the recap does not disappear.
    const interval = setInterval(
      () => paint(performance.now() - start),
      1000 / FPS
    );
    setTimeout(() => {
      clearInterval(interval);
      resolve();
    }, ms);
  });

export const recordTimelapse = async ({
  getSvg,
  frames,
  showStep,
  width = 720,
  filename,
}: {
  getSvg: () => SVGSVGElement | null | undefined;
  frames: readonly Pick<TimelapseFrame, 'duration' | 'transition'>[];
  /** 화면을 i 번째 장면으로 바꾼다(React 상태) */
  showStep: (step: number) => void;
  width?: number;
  filename: string;
}): Promise<File> => {
  const mimeType = pickMimeType();
  const cache: ImageCache = new Map();
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const chunks: Blob[] = [];
  let recorder: MediaRecorder | null = null;
  let previous: HTMLImageElement | undefined;
  let stream: MediaStream | undefined;

  try {
    for (const [step, frame] of frames.entries()) {
      showStep(step);
      await nextPaint();
      const svg = getSvg();
      if (!svg) throw new Error('장면을 찾지 못했어요');
      const { image, height } = await sceneToImage(svg, width, cache);
      const from = previous;
      const paint = (elapsed: number) => {
        if (from && frame.transition && elapsed < frame.transition) {
          context.drawImage(from, 0, 0, width, height);
          context.globalAlpha = elapsed / frame.transition;
        }
        context.drawImage(image, 0, 0, width, height);
        context.globalAlpha = 1;
      };
      if (!recorder) {
        canvas.width = width;
        canvas.height = height;
        paint(0);
        stream = canvas.captureStream(FPS);
        recorder = new MediaRecorder(stream, {
          mimeType: mimeType || undefined,
        });
        recorder.ondataavailable = (event) => chunks.push(event.data);
        recorder.start();
      } else {
        paint(0);
      }
      await holdFrame(paint, frame.duration);
      previous = image;
    }

    if (!recorder) throw new Error('영상 장면을 찾지 못했어요');
    const done = new Promise<void>((resolve) => {
      recorder!.onstop = () => resolve();
    });
    recorder.stop();
    await done;
    const type = (recorder.mimeType || mimeType || 'video/webm').split(';', 1)[0];
    const extension = type.includes('mp4') ? 'mp4' : 'webm';
    return new File(chunks, `${filename}.${extension}`, { type });
  } finally {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    stream?.getTracks().forEach((track) => track.stop());
  }
};
