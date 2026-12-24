import { spinePixels, validSpine } from '@/entities/book/model/shelfPixels';
import { bindingForSlot } from '@/entities/book/model/spinePresentation';

import type { SpineProfile } from '@/entities/book/model/spinePresentation';

const analyze = async (src: string): Promise<SpineProfile | null> => {
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    const { naturalWidth, naturalHeight } = image;
    const scale = Math.min(1, 360 / naturalHeight);
    const width = Math.round(naturalWidth * scale);
    const height = Math.round(naturalHeight * scale);
    if (!validSpine({ width, height })) return null;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.fillStyle = 'white';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    const profile = spinePixels({ width, height, data, channels: 4 });
    return { ...profile, aspect: naturalWidth / naturalHeight };
  } catch {
    return null;
  }
};

/** The snapshot can clone the spine before the live shelf's lazy color analysis finishes. */
export const fillSnapshotSpine = async (
  image: SVGImageElement,
  src: string,
  analyzed: Map<string, Promise<SpineProfile | null>>
) => {
  const offset = image.previousElementSibling;
  if (!offset?.hasAttribute('data-spine-binding-pending')) return;
  const fallback = image.parentElement
    ?.querySelector('[data-shelf-book-face]')
    ?.getAttribute('fill');
  if (fallback) offset.setAttribute('fill', fallback);

  const pending = analyzed.get(src) ?? analyze(src);
  analyzed.set(src, pending);
  const profile = await pending;
  if (!profile) return;
  const h = Number(image.getAttribute('height'));
  const w = Number(image.getAttribute('width'));
  const binding = bindingForSlot(profile, w, h);
  if (!binding) return;
  offset.setAttribute('fill', binding.color);
  if (binding.lower && binding.split) {
    const lower = offset.cloneNode(false) as SVGRectElement;
    const y = Number(image.getAttribute('y'));
    lower.setAttribute('y', String(y + h * binding.split));
    lower.setAttribute('height', String(h * (1 - binding.split)));
    lower.setAttribute('fill', binding.lower);
    image.before(lower);
  }
};
