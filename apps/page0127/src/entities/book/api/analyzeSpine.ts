import {
  convertIndexedToRgb,
  decode as decodePng,
  hasPngSignature,
} from 'fast-png';
import { decode } from 'jpeg-js';

import { readJpegSize } from '@/shared/lib/jpegSize';
import { readImageSize } from '@/shared/lib/og/imageSize';

import {
  coverPixels,
  spinePixels,
  validCover,
  validSpine,
} from '../model/shelfPixels';

import type { SpineProfile } from '../model/spinePresentation';

function imageHeader(bytes: Uint8Array) {
  return bytes.length >= 24 && hasPngSignature(bytes)
    ? readImageSize(Uint8Array.from(bytes.subarray(0, 24)).buffer)
    : readJpegSize(bytes);
}

function rgbPixels(bytes: Uint8Array) {
  if (!hasPngSignature(bytes))
    return decode(bytes, {
      useTArray: true,
      formatAsRGBA: false,
      maxResolutionInMP: 1,
      maxMemoryUsageInMB: 24,
      tolerantDecoding: false,
    }).data;
  const png = decodePng(bytes);
  if (!png.palette && png.depth !== 8) return null;
  const data = png.palette ? convertIndexedToRgb(png) : png.data;
  const count = png.width * png.height;
  const channels = data.length / count;
  if (channels === 3) return data;
  const rgb = new Uint8Array(count * 3);
  for (let i = 0; i < count; i++) {
    const k = i * channels;
    const alpha =
      channels === 4 || channels === 2 ? data[k + channels - 1] / 255 : 1;
    for (let c = 0; c < 3; c++)
      rgb[3 * i + c] = Math.round(
        data[k + (channels >= 3 ? c : 0)] * alpha + 255 * (1 - alpha)
      );
  }
  return rgb;
}

// WebP 교체본은 헤더로 크기를 제한한 뒤 기존 공유 카드용 디코더를 재사용한다.
export async function analyzeShelfSpine(bytes: Uint8Array) {
  if (bytes[0] !== 0x52) return analyzeSpine(bytes);
  const buffer = Uint8Array.from(bytes).buffer;
  const size = readImageSize(buffer);
  if (!size || !validSpine(size)) return null;
  const { webpToPng } = await import('@/shared/lib/og/webpToPng');
  const png = await webpToPng(buffer);
  return png ? analyzeSpine(png) : null;
}

export function analyzeSpine(bytes: Uint8Array): SpineProfile | null {
  const size = imageHeader(bytes);
  if (!size || !validSpine(size)) return null;
  const data = rgbPixels(bytes);
  return data ? spinePixels({ ...size, data, channels: 3 }) : null;
}

export function coverSpineColor(bytes: Uint8Array): string | null {
  const size = imageHeader(bytes);
  if (!size || !validCover(size)) return null;
  const data = rgbPixels(bytes);
  return data ? coverPixels({ ...size, data, channels: 3 }) : null;
}
