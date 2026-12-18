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

import { paintSpineEdges, spineImageSize } from './bookSpineEdges';

/** 그림 주소 → data URL. 영상처럼 여러 장을 그릴 때는 같은 캐시를 넘겨 한 번만 받는다 */
export type ImageCache = Map<string, Promise<string | null>>;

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

/** 장면 SVG → 그려 넣을 수 있는 <img>(그림은 모두 data URL 로 들어 있다) */
export const sceneToImage = async (
  svg: SVGSVGElement,
  width: number,
  cache: ImageCache = new Map()
): Promise<{ image: HTMLImageElement; height: number }> => {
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
  // 이미지 안에서 애니메이션이 처음부터 시작되지 않도록 캡처 순간의 구름 위치를 고정한다.
  const savedClouds = clone.querySelectorAll<SVGGElement>(
    '[data-layer="window-cloud"]'
  );
  svg
    .querySelectorAll('[data-layer="window-cloud"]')
    .forEach((cloud, index) => {
      const savedCloud = savedClouds[index];
      savedCloud.style.animation = 'none';
      savedCloud.style.transform = getComputedStyle(cloud).transform;
    });
  clone
    .querySelectorAll('[data-export-exclude]')
    .forEach((part) => part.remove());

  await Promise.all(
    [...clone.querySelectorAll('image')].map(async (image) => {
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
      if (image.hasAttribute('data-book-spine-art') &&
          !image.previousElementSibling?.hasAttribute('data-spine-edges-ready')) {
        // Replay frames can be captured before the corresponding SVG image has loaded.
        const size = await spineImageSize(href, image.getAttribute('href')!);
        if (size && !isSpineShaped({ naturalWidth: size.width, naturalHeight: size.height })) {
          image.remove();
        } else {
          paintSpineEdges(image, size);
        }
      }
    })
  );

  const xml = new XMLSerializer().serializeToString(clone);
  const svgUrl = URL.createObjectURL(
    new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  );
  try {
    const image = new Image();
    image.src = svgUrl;
    await image.decode();
    return { image, height };
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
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
