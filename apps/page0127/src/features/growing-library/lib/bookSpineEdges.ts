const SVG_NS = 'http://www.w3.org/2000/svg';
const sizes = new Map<string, Promise<{ width: number; height: number } | null>>();

export const spineImageSize = (key: string, href = key) => {
  const cached = sizes.get(key);
  if (cached) return cached;

  const image = new Image();
  image.src = href;
  const size = image.decode().then(
    () => ({ width: image.naturalWidth, height: image.naturalHeight }),
    () => {
      if (sizes.get(key) === size) sizes.delete(key);
      return null;
    }
  );
  if (sizes.size >= 1024) {
    const oldest = sizes.keys().next().value;
    if (oldest !== undefined) sizes.delete(oldest);
  }
  sizes.set(key, size);
  return size;
};

/** Extend only the edge pixels where the undistorted spine leaves its slot empty. */
export const paintSpineEdges = (
  image: SVGImageElement,
  natural: { width: number; height: number } | null
) => {
  const edges = image.previousElementSibling;
  const href = image.getAttribute('href');
  if (!edges?.hasAttribute('data-spine-edges') || !natural?.width || !natural.height || !href) return;

  const x = Number(image.getAttribute('x'));
  const y = Number(image.getAttribute('y'));
  const width = Number(image.getAttribute('width'));
  const height = Number(image.getAttribute('height'));

  const slice = (left: number, w: number, h: number, viewBox: string) => {
    const crop = document.createElementNS(SVG_NS, 'svg');
    crop.setAttribute('x', String(left));
    crop.setAttribute('y', String(y));
    crop.setAttribute('width', String(w));
    crop.setAttribute('height', String(h));
    crop.setAttribute('viewBox', viewBox);
    crop.setAttribute('overflow', 'hidden');
    crop.setAttribute('preserveAspectRatio', 'none');

    const strip = document.createElementNS(SVG_NS, 'image');
    strip.setAttribute('href', href);
    strip.setAttribute('width', String(natural.width));
    strip.setAttribute('height', String(natural.height));
    crop.append(strip);
    return crop;
  };

  edges.replaceChildren();
  edges.setAttribute('data-spine-edges-ready', '');

  // The original art meets the narrower slot at the floor. Match its top edge
  // across the remaining space so the fallback book color does not form a cap.
  const topGap = height - (width * natural.height) / natural.width;
  if (topGap > 0.001) {
    edges.append(slice(x, width, topGap, `0 0 ${natural.width} 1`));
    return;
  }

  const gap = (width - (height * natural.width) / natural.height) / 2;
  if (gap <= 0.001) return;

  for (const [left, sourceLeft, sourceRight] of [
    [x, 0, natural.width - 1],
    [x + width - gap, natural.width - 1, 0],
  ]) {
    const band = document.createElementNS(SVG_NS, 'g');
    band.style.isolation = 'isolate';
    const edge = slice(left, gap, height, `${sourceLeft} 0 1 ${natural.height}`);
    const reflected = slice(left, gap, height, `${sourceRight} 0 1 ${natural.height}`);
    // The opposite edge reduces dark streaks where lettering touches the crop.
    reflected.style.mixBlendMode = 'lighten';
    band.append(edge, reflected);
    edges.append(band);
  }
};
