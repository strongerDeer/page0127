/**
 * 서재 장면(SVG)을 PNG 한 장으로 저장한다 — 공유 카드 "이미지로 저장".
 *
 * 왜 이렇게 하나:
 * - SVG 를 <img> 로 그려 canvas 에 옮기면, 그 안의 <image href> 는 따로 불러오지 않는다(보안상 막힘).
 *   그래서 모든 그림을 미리 data URL 로 바꿔 SVG 안에 넣는다.
 * - YES24·Storage 처럼 다른 출처 그림을 canvas 에 그리면 canvas 가 "오염"돼 저장이 막힌다(CORS).
 *   같은 출처인 Next 이미지 최적화(/_next/image)를 거쳐 받으면 오염되지 않는다
 *   (next.config 의 images.remotePatterns 에 YES24·Storage 가 이미 열려 있다).
 */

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

export const exportSceneImage = async (
  svg: SVGSVGElement,
  { width = 1080, filename = 'page0127-library.png' } = {}
): Promise<void> => {
  const viewBox = svg.viewBox.baseVal;
  const height = Math.round((width * viewBox.height) / viewBox.width);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.removeAttribute('style');

  const cache = new Map<string, Promise<string | null>>();
  await Promise.all(
    [...clone.querySelectorAll('image')].map(async (image) => {
      const href = image.getAttribute('href');
      if (!href || href.startsWith('data:')) return;
      if (!cache.has(href)) cache.set(href, toDataUrl(href));
      const data = await cache.get(href)!;
      if (data) image.setAttribute('href', data);
      else image.remove();
    })
  );

  const xml = new XMLSerializer().serializeToString(clone);
  const svgUrl = URL.createObjectURL(
    new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  );
  try {
    const picture = new Image();
    picture.src = svgUrl;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')!.drawImage(picture, 0, 0, width, height);
    const png = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    );
    if (!png) throw new Error('이미지를 만들지 못했어요');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(png);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
};
