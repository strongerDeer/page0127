/**
 * 서재 장면(SVG)을 그림으로 — 공유 카드 "이미지로 저장"과 "1년 돌려보기 영상".
 *
 * 왜 이렇게 하나:
 * - SVG 를 <img> 로 그려 canvas 에 옮기면, 그 안의 <image href> 는 따로 불러오지 않는다(보안상 막힘).
 *   그래서 모든 그림을 미리 data URL 로 바꿔 SVG 안에 넣는다.
 * - YES24·Storage 처럼 다른 출처 그림을 canvas 에 그리면 canvas 가 "오염"돼 저장이 막힌다(CORS).
 *   같은 출처인 Next 이미지 최적화(/_next/image)를 거쳐 받으면 오염되지 않는다
 *   (next.config 의 images.remotePatterns 에 YES24·Storage 가 이미 열려 있다).
 */

import { isSpineShaped } from '@/entities/book/model/spineShape';

import { WINDOW_PANES } from '../config/backgrounds';
import { RECAP_REVEAL } from '../model/timelapse';
import { fillSnapshotSpine } from './fillSnapshotSpine';
import { prepareBookArrivals } from './paintBookArrivals';
import { spineImageSize } from './spineImageSize';

import type { SpineProfile } from '@/entities/book/model/spinePresentation';

/** 그림 주소 → data URL. 영상처럼 여러 장을 그릴 때는 같은 캐시를 넘겨 한 번만 받는다 */
export type ImageCache = Map<string, Promise<string | null>>;
export type CloudImageCache = Map<string, Promise<HTMLImageElement | null>>;

const toDataUrl = async (href: string): Promise<string | null> => {
  const absolute = new URL(href, window.location.href);
  const url =
    absolute.origin === window.location.origin
      ? absolute.href
      : `/_next/image?url=${encodeURIComponent(absolute.href)}&w=640&q=85`;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const loadCloudImage = async (href: string, cache: ImageCache) => {
  if (!cache.has(href)) cache.set(href, toDataUrl(href));
  const data = await cache.get(href);
  if (!data) return null;
  const image = new Image();
  image.src = data;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
};

const getCloudPainter = async (
  sky: SVGGElement,
  images: CloudImageCache,
  cache: ImageCache,
  { x, y, scale }: { x: number; y: number; scale: number }
) => {
  // 확장 책장은 세로 영상 안에 축소된다. 따로 그리는 구름에도 같은 변환을 쓴다.
  const panorama = sky.closest<SVGGElement>('[data-replay-panorama]')?.transform.baseVal.consolidate()?.matrix;
  const clouds = await Promise.all(
    [...sky.querySelectorAll<SVGGElement>('[data-layer="window-cloud"]')].map(async (cloud) => {
      const art = cloud.querySelector('image');
      const href = art?.getAttribute('href');
      if (!art || !href) return null;
      if (!images.has(href)) images.set(href, loadCloudImage(href, cache));
      const image = await images.get(href);
      if (!image) return null;
      const width = art.width.baseVal.value;
      const height = art.height.baseVal.value;
      const fit = Math.min(width / image.naturalWidth, height / image.naturalHeight);
      const drawWidth = image.naturalWidth * fit;
      const drawHeight = image.naturalHeight * fit;
      return {
        image,
        left: art.x.baseVal.value + (width - drawWidth) / 2,
        top: art.y.baseVal.value + (height - drawHeight) / 2,
        width: drawWidth,
        height: drawHeight,
        opacity: Number(cloud.getAttribute('opacity') ?? 1),
        distance: parseFloat(cloud.style.getPropertyValue('--gl-cloud-distance')),
        duration: parseFloat(cloud.style.getPropertyValue('--gl-cloud-duration')),
        start: parseFloat(cloud.style.getPropertyValue('--gl-cloud-rest')),
      };
    })
  );
  const filter = sky.style.filter;

  return (context: CanvasRenderingContext2D, timeMs: number) => {
    context.save();
    context.scale(scale, scale);
    context.translate(-x, -y);
    if (panorama) context.transform(panorama.a, panorama.b, panorama.c, panorama.d, panorama.e, panorama.f);
    context.beginPath();
    for (const pane of WINDOW_PANES) {
      context.rect(pane.x, pane.y, pane.w, pane.h);
    }
    context.clip();
    if (filter) context.filter = filter;
    const alpha = context.globalAlpha;
    for (const cloud of clouds) {
      if (!cloud) continue;
      // The video compresses a longer drift into a few seconds. The wrap is outside the panes.
      const passes = (timeMs / 1000) * 6 / cloud.duration;
      const offset = (cloud.start + passes * cloud.distance) % cloud.distance;
      context.globalAlpha = alpha * cloud.opacity;
      context.drawImage(cloud.image, cloud.left + offset, cloud.top, cloud.width, cloud.height);
    }
    context.restore();
  };
};

const decodeSvg = async (svg: SVGSVGElement) => {
  const xml = new XMLSerializer().serializeToString(svg);
  const svgUrl = URL.createObjectURL(
    new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  );
  try {
    const image = new Image();
    image.src = svgUrl;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
};

// 녹화는 정지 SVG를 쓰므로 결산의 지연 요소만 분리해 프레임 시간에 맞춰 그린다.
const prepareRecap = (svg: SVGSVGElement, view: DOMRect, scale: number) => {
  const parts = Array.from(svg.querySelectorAll<SVGGraphicsElement>('[data-recap-delay]'));
  if (!parts.length) return;
  const font = svg.querySelector('[data-layer="year-recap"]')?.getAttribute('font-family');
  const layers = parts.map(async (part) => {
    const delay = Number(part.dataset.recapDelay);
    part.remove();
    if (part instanceof SVGRectElement) {
      const x = part.x.baseVal.value;
      const h = part.height.baseVal.value;
      const bottom = part.y.baseVal.value + h;
      const w = part.width.baseVal.value;
      const radius = part.rx.baseVal.value;
      const fill = part.getAttribute('fill')!;
      return { delay, draw(ctx: CanvasRenderingContext2D, progress: number) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.roundRect(x, bottom - h * progress, w, h * progress, radius);
        ctx.fill();
      } };
    }
    const layer = svg.cloneNode(false) as SVGSVGElement;
    if (font) layer.setAttribute('font-family', font);
    layer.append(part);
    const image = await decodeSvg(layer);
    return { delay, draw(ctx: CanvasRenderingContext2D, progress: number) {
      ctx.save();
      ctx.globalAlpha *= progress;
      ctx.drawImage(image, view.x, view.y, view.width, view.height);
      ctx.restore();
    } };
  });
  return Promise.all(layers).then((ready) =>
    (ctx: CanvasRenderingContext2D, elapsed: number) => {
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(-view.x, -view.y);
      for (const { delay, draw } of ready) {
        if (elapsed <= delay) continue;
        const t = Math.min(1, (elapsed - delay) / RECAP_REVEAL.duration);
        draw(ctx, 1 - (1 - t) ** 3);
      }
      ctx.restore();
    }
  );
};

/** 장면 SVG → 그려 넣을 수 있는 <img>(그림은 모두 data URL 로 들어 있다) */
export const sceneToImage = async (
  svg: SVGSVGElement,
  width: number,
  cache: ImageCache = new Map(),
  options?: { cloudImages?: CloudImageCache; snapshot?: boolean }
) => {
  const cloudImages = options?.cloudImages;
  const snapshotSpines = options?.snapshot
    ? new Map<string, Promise<SpineProfile | null>>()
    : null;
  const viewBox = svg.viewBox.baseVal;
  const height = Math.round((width * viewBox.height) / viewBox.width);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.removeAttribute('style');
  // SVG를 이미지로 열면 등장 애니메이션이 투명한 첫 프레임부터 재생된다.
  const animatedClasses = ['gl-season-in', 'gl-book-fresh', 'gl-appear', 'gl-window-in'];
  clone.querySelectorAll(animatedClasses.map((name) => `.${name}`).join(', '))
    .forEach((part) => part.classList.remove(...animatedClasses));
  const movingSky = cloudImages
    ? clone.querySelector<SVGGElement>('[data-layer="moving-sky"]')
    : null;
  const cloudPainter = movingSky && cloudImages
    ? getCloudPainter(movingSky, cloudImages, cache, {
        x: viewBox.x,
        y: viewBox.y,
        scale: width / viewBox.width,
      })
    : undefined;
  const savedClouds = clone.querySelectorAll<SVGGElement>(
    '[data-layer="window-cloud"]'
  );
  // 공유 이미지는 그 순간의 구름 위치를 고정한다.
  svg
    .querySelectorAll('[data-layer="window-cloud"]')
    .forEach((cloud, index) => {
      const savedCloud = savedClouds[index];
      savedCloud.style.animation = 'none';
      savedCloud.style.transform = getComputedStyle(cloud).transform;
    });
  movingSky?.remove();
  clone
    .querySelectorAll('[data-export-exclude]')
    .forEach((part) => part.remove());

  // 창문 글씨와 오프닝 제목은 배경과 독립적으로 나타나고 사라진다.
  const title = cloudImages ? clone.querySelector('[data-replay-intro-title]') : null;
  const titleSvg = title ? (clone.cloneNode(false) as SVGSVGElement) : null;
  if (titleSvg && title) titleSvg.append(title);

  const greeting = cloudImages ? clone.querySelector('[data-replay-greeting]') : null;
  const greetingSvg = greeting ? (clone.cloneNode(false) as SVGSVGElement) : null;
  if (greetingSvg && greeting) greetingSvg.append(greeting);

  await Promise.all(
    [...clone.querySelectorAll<SVGImageElement>('image')].map(async (image) => {
      const href = image.getAttribute('href');
      if (!href) return;
      if (!href.startsWith('data:')) {
        if (!cache.has(href)) cache.set(href, toDataUrl(href));
        const data = await cache.get(href)!;
        if (!data) {
          image.remove();
          return;
        }
        image.setAttribute('href', data);
      }
      if (image.hasAttribute('data-book-spine-art')) {
        // Replay frames can be captured before the corresponding SVG image has loaded.
        const size = await spineImageSize(href, image.getAttribute('href')!);
        if (size && !isSpineShaped({ naturalWidth: size.width, naturalHeight: size.height })) {
          image.remove();
        } else if (snapshotSpines) {
          await fillSnapshotSpine(image, image.getAttribute('href')!, snapshotSpines);
        }
      }
    })
  );

  clone.querySelector('[data-recap-animation]')?.remove();
  const recap = cloudImages ? prepareRecap(clone, viewBox, width / viewBox.width) : undefined;
  const [image, paintClouds, greetingImage, introTitleImage, paintRecap] = await Promise.all([
    decodeSvg(clone),
    cloudPainter,
    greetingSvg ? decodeSvg(greetingSvg) : undefined,
    titleSvg ? decodeSvg(titleSvg) : undefined,
    recap,
  ]);
  const paintArrivals = cloudImages
    ? await prepareBookArrivals(clone, viewBox, width / viewBox.width, decodeSvg)
    : undefined;
  return { image, height, paintClouds, greetingImage, introTitleImage, paintRecap, paintArrivals };
};

export const downloadBlob = (blob: Blob, filename: string) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

export const exportSceneImage = async (
  svg: SVGSVGElement,
  { width = 1080, filename = 'page0127-library.png' } = {}
): Promise<File> => {
  const { image, height } = await sceneToImage(svg, width);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(image, 0, 0, width, height);
  const png = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  );
  if (!png) throw new Error('이미지를 만들지 못했어요');
  return new File([png], filename, { type: 'image/png' });
};
