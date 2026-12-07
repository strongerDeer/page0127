import { downloadBlob, type ImageCache, sceneToImage } from './exportSceneImage';

/**
 * 1년 돌려보기 영상 — 달마다 장면을 한 장씩 그려 canvas 에 올리고, canvas 를 그대로 녹화한다.
 *
 * MediaRecorder 는 "canvas 에 지금 보이는 것"을 초당 30장 찍는다. 그래서 한 달 그림을 그린 뒤
 * frameMs 동안 그대로 두면 그만큼 그 달이 영상에 남는다(따로 프레임을 이어 붙일 필요가 없다).
 * 형식: 사파리는 mp4, 크롬은 webm 만 녹화할 수 있어 되는 쪽을 고른다.
 */
const pickMimeType = () =>
  ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((type) =>
    MediaRecorder.isTypeSupported(type)
  ) ?? '';

const nextPaint = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  );

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const recordTimelapse = async ({
  getSvg,
  steps,
  showStep,
  width = 720,
  frameMs = 700,
  holdFor = () => 1,
  filename,
}: {
  getSvg: () => SVGSVGElement | null | undefined;
  /** 몇 장면(달)인지 */
  steps: number;
  /** 화면을 i 번째 장면으로 바꾼다(React 상태) */
  showStep: (step: number) => void;
  width?: number;
  frameMs?: number;
  /** 장면마다 frameMs 의 몇 배 머물지 */
  holdFor?: (step: number) => number;
  filename: string;
}): Promise<void> => {
  const mimeType = pickMimeType();
  const cache: ImageCache = new Map();
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const chunks: Blob[] = [];
  let recorder: MediaRecorder | null = null;

  for (let step = 0; step < steps; step += 1) {
    showStep(step);
    await nextPaint();
    const svg = getSvg();
    if (!svg) throw new Error('장면을 찾지 못했어요');
    const { image, height } = await sceneToImage(svg, width, cache);
    if (!recorder) {
      canvas.width = width;
      canvas.height = height;
      context.drawImage(image, 0, 0, width, height);
      recorder = new MediaRecorder(canvas.captureStream(30), {
        mimeType: mimeType || undefined,
      });
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.start();
    } else {
      context.drawImage(image, 0, 0, width, height);
    }
    await wait(frameMs * holdFor(step));
  }

  if (!recorder) return;
  const done = new Promise<void>((resolve) => {
    recorder!.onstop = () => resolve();
  });
  recorder.stop();
  await done;
  const type = recorder.mimeType || mimeType || 'video/webm';
  const extension = type.includes('mp4') ? 'mp4' : 'webm';
  downloadBlob(new Blob(chunks, { type }), `${filename}.${extension}`);
};
