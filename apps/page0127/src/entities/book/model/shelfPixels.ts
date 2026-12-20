import { isSpineShaped } from './spineShape';

import type { SpineProfile } from './spinePresentation';

type Pixels = {
  width: number;
  height: number;
  data: ArrayLike<number>;
  channels: 3 | 4;
};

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

export function validSpine({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    height >= 80 &&
    height <= 2400 &&
    width * height <= 600_000 &&
    width >= 2 &&
    isSpineShaped({ naturalWidth: width, naturalHeight: height })
  );
}
export function validCover({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    width >= 32 &&
    height >= 48 &&
    width * height <= 1_000_000 &&
    width / height > 0.3
  );
}

/** 서버 RGB와 브라우저 캔버스의 RGBA에 같은 기준을 적용한다. */
export function spinePixels({
  width,
  height,
  data,
  channels,
}: Pixels): SpineProfile {
  const result: SpineProfile = { aspect: width / height };
  const pixel = (x: number, y: number): RGB => {
    const i = (y * width + x) * channels;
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
  // 제본 곡면의 반사광은 좌우 밝기가 다르다. 각 면이 자체적으로 안정적인지
  // 따로 검사한다. 글자·무늬가 가장자리에 닿으면 기존처럼 원본 폭을 유지한다.
  if (!result.sides && detail < height * 0.08) {
    const band = (start: number, end: number) => {
      const a = average(left, start, end),
        b = average(right, start, end);
      const offset = a.map((v, i) => v - b[i]);
      if (
        Math.max(...offset) - Math.min(...offset) > 125 ||
        distance(a, b) > 135
      )
        return;
      let outliers = 0;
      for (let y = start; y < end; y++) {
        if (distance(a, left[y]) > 60 || distance(b, right[y]) > 60) outliers++;
      }
      if (outliers > (end - start) * 0.18) return;
      // 반사광이 섞인 쪽보다 채도가 높은 면에 가중치를 둔다.
      const saturation = (v: RGB) => Math.max(...v) - Math.min(...v);
      const vivid = saturation(a) > saturation(b) ? a : b;
      return color(average([a, b, vivid, vivid]));
    };
    const upper = band(0, split);
    const lower = split === height ? undefined : band(split, height);
    if (upper && (split === height || lower)) {
      result.sides = lower
        ? { color: upper, lower, split: split / height }
        : { color: upper };
    }
  }
  return result;
}

/** 표지의 제본 쪽에 가중치를 둬 제목·삽화보다 바탕에 가까운 색을 찾는다. */
export function coverPixels({ width, height, data, channels }: Pixels) {
  const groups = new Map<number, { sum: RGB; weight: number }>();
  // 인쇄 테두리는 건너뛰고 작은 격자에서 비슷한 색을 묶는다.
  for (let y = 1; y < 48; y++)
    for (let x = 1; x < 32; x++) {
      const i =
        channels *
        (Math.floor((y * height) / 48) * width + Math.floor((x * width) / 32));
      const key =
        ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5);
      const bin = groups.get(key) ?? { sum: [0, 0, 0], weight: 0 };
      const weight = x <= 5 ? 4 : 1;
      for (let c = 0; c < 3; c++) bin.sum[c] += data[i + c] * weight;
      bin.weight += weight;
      groups.set(key, bin);
    }
  const best = [...groups.values()].sort((a, b) => b.weight - a.weight)[0];
  return color([
    best.sum[0] / best.weight,
    best.sum[1] / best.weight,
    best.sum[2] / best.weight,
  ]);
}
