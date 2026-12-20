import { decode } from 'jpeg-js';

import { readJpegSize } from '@/shared/lib/jpegSize';

import { isSpineShaped } from '../model/spineShape';

import type { SpineProfile } from '../model/spinePresentation';

type RGB = [number, number, number];
const distance = (a: RGB, b: RGB) =>
  Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
const color = (v: RGB) =>
  '#' + v.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
const average = (values: RGB[], start = 0, end = values.length): RGB => {
  let r = 0,
    g = 0,
    b = 0;
  for (let i = start; i < end; i++) {
    r += values[i][0];
    g += values[i][1];
    b += values[i][2];
  }
  const n = end - start;
  return [r / n, g / n, b / n];
};

/** 작은 JPEG의 가장자리만 판정한다. 본문이나 무늬를 복제하지 않는다. */
export function analyzeSpine(bytes: Uint8Array): SpineProfile | null {
  const size = readJpegSize(bytes);
  if (
    !size ||
    size.height < 80 ||
    size.height > 1600 ||
    size.width < 2 ||
    !isSpineShaped({ naturalWidth: size.width, naturalHeight: size.height })
  )
    return null;
  const { width, height, data } = decode(bytes, {
    useTArray: true,
    formatAsRGBA: false,
    maxResolutionInMP: 1,
    maxMemoryUsageInMB: 16,
    tolerantDecoding: false,
  });
  const result: SpineProfile = { aspect: width / height };
  const pixel = (x: number, y: number): RGB => {
    const i = (y * width + x) * 3;
    return [data[i], data[i + 1], data[i + 2]];
  };
  // 위쪽 3%가 단색에 가까운 경우에만 빈 윗면을 채운다.
  const top = Array.from(
    { length: width * Math.floor(height * 0.03) },
    (_, i) => pixel(i % width, Math.floor(i / width))
  );
  const mean = average(top);
  if (top.filter((p) => distance(p, mean) > 32).length < top.length * 0.025)
    result.top = color(mean);

  // 양쪽 5%에서 가장 큰 색 변화 한 곳을 찾고, 최대 두 띠로 설명되는지 확인한다.
  const edge = Math.max(2, Math.ceil(width * 0.05));
  const side = (x: number, y: number) =>
    average(Array.from({ length: edge }, (_, i) => pixel(x + i, y)));
  const left: RGB[] = [],
    right: RGB[] = [],
    rows: RGB[] = [];
  for (let y = 0; y < height; y++) {
    left.push(side(0, y));
    right.push(side(width - edge, y));
    rows.push(average([left[y], right[y]]));
  }
  const span = Math.max(2, Math.round(height / 75));
  let gap = 48,
    split = height;
  for (let y = span; y < height - span; y++) {
    const diff = distance(
      average(rows, y - span, y),
      average(rows, y, y + span)
    );
    if (diff > gap) {
      gap = diff;
      split = y;
    }
  }
  const first = average(rows, 0, split);
  const last = split === height ? first : average(rows, split);
  let noise = 0;
  let detail = 0;
  for (let y = 0; y < height; y++) {
    const target = y < split ? first : last;
    // 교차하는 밝은 선과 어두운 선이 평균에서 무채색으로 상쇄되는 경우를 제외한다.
    for (let x = 0; x < edge; x++) {
      if (
        distance(pixel(x, y), left[y]) > 72 ||
        distance(pixel(width - 1 - x, y), right[y]) > 72
      ) {
        detail++;
        break;
      }
    }
    if (
      Math.max(
        distance(left[y], right[y]),
        distance(left[y], target),
        distance(right[y], target)
      ) > 40
    )
      noise++;
  }
  // 표면 결이나 작은 인쇄는 허용하되, 92% 이상이 두 바탕색에 가까워야 한다.
  if (noise < height * 0.08 && detail < height * 0.08)
    result.sides =
      split === height
        ? { color: color(first) }
        : { color: color(first), lower: color(last), split: split / height };
  return result;
}
