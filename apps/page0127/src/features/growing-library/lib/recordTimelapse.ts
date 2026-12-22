import { introTitleOpacity, REPLAY_GREETING_FADE_MS, type TimelapseFrame } from '../model/timelapse';
import {
  type CloudImageCache,
  type ImageCache,
  sceneToImage,
} from './exportSceneImage';

/**
 * 1년 돌려보기 영상 — 월별 장면과 새 책의 움직임을 canvas 에 올리고, canvas 를 그대로 녹화한다.
 *
 * 녹화를 시작하기 전에 장면을 준비해 그림을 받는 동안 영상이 멈추지 않게 한다.
 * 녹화 중에는 달이 넘어갈 때 장면을 겹쳐 그리고 창가 구름을 같은 방향으로 움직인다.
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

// 녹화가 밀려도 한 번에 여러 권의 등장 시점을 건너뛰지 않는다.
export const holdFrame = (paint: (elapsed: number) => void, ms: number) =>
  new Promise<void>((resolve) => {
    const frameMs = 1000 / FPS;
    let last = performance.now();
    let elapsed = 0;
    const tick = (now: number) => {
      const delta = now - last;
      if (delta >= frameMs - 1 || elapsed + delta >= ms) {
        last = now;
        elapsed = Math.min(ms, elapsed + Math.min(delta, frameMs * 1.5));
        paint(elapsed);
      }
      if (elapsed >= ms) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

export const recordTimelapse = async ({
  getSvg,
  frames,
  showStep,
  width = 720,
  canvas = document.createElement('canvas'),
  filename,
}: {
  getSvg: () => SVGSVGElement | null | undefined;
  frames: readonly Pick<TimelapseFrame, 'duration' | 'transition'>[];
  /** 화면을 i 번째 장면으로 바꾼다(React 상태) */
  showStep: (step: number) => void;
  width?: number;
  canvas?: HTMLCanvasElement;
  filename: string;
}): Promise<File> => {
  const mimeType = pickMimeType();
  const cache: ImageCache = new Map();
  const cloudImages: CloudImageCache = new Map();
  const context = canvas.getContext('2d')!;
  const chunks: Blob[] = [];
  const bitmaps: ImageBitmap[] = [];
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | undefined;

  try {
    const scenes = [];
    for (const step of frames.keys()) {
      showStep(step);
      await nextPaint();
      const svg = getSvg();
      if (!svg) throw new Error('장면을 찾지 못했어요');
      const scene = await sceneToImage(svg, width, cache, { cloudImages });
      // SVG를 처음 그리는 비용도 녹화 전에 지불한다. SVG 비트맵 변환이
      // 지원되지 않는 브라우저에서는 디코딩한 원본을 그대로 그린다.
      let image: CanvasImageSource = scene.image;
      if (typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(scene.image).catch(() => null);
        if (bitmap) {
          bitmaps.push(bitmap);
          image = bitmap;
        }
      }
      scenes.push({ ...scene, image });
    }

    // 월 전환의 투명도가 책과 빈 자리 조각에 중복 적용되지 않게 먼저 합성한다.
    const staging = document.createElement('canvas');
    staging.width = width;
    staging.height = scenes[0].height;
    const layerContext = staging.getContext('2d')!;
    let timelineMs = 0;
    for (const [step, frame] of frames.entries()) {
      const scene = scenes[step];
      const previous = scenes[step - 1];
      const { height } = scene;
      // 녹화 중에는 준비된 그림만 사용한다. 여기서 서재 전체를 다시 그리면
      // 다음 장면의 첫 수백 ms가 React 렌더링에 가려진다.
      const paintScene = (layer: typeof scene, time: number, age = Infinity) => {
        if (layer.paintArrivals && age !== Infinity) {
          layerContext.drawImage(layer.image, 0, 0, width, height);
          layer.paintArrivals(layerContext, layer.image, age);
          context.drawImage(staging, 0, 0);
        } else {
          context.drawImage(layer.image, 0, 0, width, height);
        }
        layer.paintClouds?.(context, time);
        if (layer.greetingImage) {
          context.save();
          context.globalAlpha *= Math.min(1, age / REPLAY_GREETING_FADE_MS);
          context.drawImage(layer.greetingImage, 0, 0, width, height);
          context.restore();
        }
        if (layer.introTitleImage && introTitleOpacity(age) > 0) {
          context.save();
          context.globalAlpha *= introTitleOpacity(age);
          context.drawImage(layer.introTitleImage, 0, 0, width, height);
          context.restore();
        }
        layer.paintRecap?.(context, age);
      };
      const paint = (elapsed: number) => {
        const time = timelineMs + elapsed;
        if (previous && frame.transition && elapsed < frame.transition) {
          paintScene(previous, time);
          const t = elapsed / frame.transition;
          context.globalAlpha = t * t * (3 - 2 * t);
        }
        paintScene(scene, time, elapsed);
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
      timelineMs += frame.duration;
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
    bitmaps.forEach((bitmap) => bitmap.close());
    stream?.getTracks().forEach((track) => track.stop());
  }
};
