import { ARRIVAL_MS } from '../model/replayArrivals';

// 동영상은 SVG 애니메이션을 재생하지 않는다. 완성된 월 장면과 새 책을
// 뺀 장면을 한 번씩만 그린 뒤 빈 자리의 작은 조각들만 보관한다.
export const prepareBookArrivals = async (
  svg: SVGSVGElement,
  view: DOMRect,
  scale: number,
  decodeSvg: (root: SVGSVGElement) => Promise<HTMLImageElement>
) => {
  const books = svg.querySelectorAll<SVGGElement>('[data-arrival-delay]');
  if (!books.length) return;

  let left = 0;
  let top = 0;
  let rowHeight = 0;
  let width = 0;
  const patches = Array.from(books, (book) => {
    const [x, y, w, h] = book.dataset.arrivalBox!.split(' ').map(Number);
    // 양옆 칸 이동과 확장 장면 축소를 적용한다. detached SVG에는 getCTM이 없다.
    let matrix = new DOMMatrix();
    for (let parent = book.parentElement; parent instanceof SVGGElement; parent = parent.parentElement) {
      const transform = parent.transform.baseVal.consolidate();
      if (transform) matrix = matrix.preMultiplySelf(transform.matrix);
    }
    const px = (v: number) => Math.round((v * matrix.a + matrix.e - view.x) * scale);
    const py = (v: number) => Math.round((v * matrix.d + matrix.f - view.y) * scale);
    const dw = px(x + w) - px(x);
    const dh = py(y + h) - py(y);
    if (left + dw > 1024) {
      top += rowHeight;
      left = 0;
      rowHeight = 0;
    }
    const patch = {
      left, top, x: px(x), y: py(y), w: dw, h: dh,
      delay: Number(book.dataset.arrivalDelay),
    };
    left += dw;
    width = Math.max(width, left);
    rowHeight = Math.max(rowHeight, dh);
    book.remove();
    return patch;
  });

  const empty = await decodeSvg(svg);
  const strip = document.createElement('canvas');
  strip.width = width;
  strip.height = top + rowHeight;
  const buffer = strip.getContext('2d')!;
  for (const p of patches) {
    buffer.drawImage(empty, p.x, p.y, p.w, p.h, p.left, p.top, p.w, p.h);
  }

  return (ctx: CanvasRenderingContext2D, full: CanvasImageSource, age: number) => {
    ctx.save();
    for (const p of patches) {
      if (age >= p.delay + ARRIVAL_MS) continue;
      ctx.globalAlpha = 1;
      ctx.drawImage(strip, p.left, p.top, p.w, p.h, p.x, p.y, p.w, p.h);
      if (age <= p.delay) continue;
      const t = (age - p.delay) / ARRIVAL_MS;
      const lift = Math.round(3 * scale * (1 - t) ** 2);
      ctx.globalAlpha = 1 - (1 - t) ** 2;
      ctx.drawImage(full, p.x, p.y, p.w, p.h, p.x, p.y - lift, p.w, p.h);
    }
    ctx.restore();
  };
};
