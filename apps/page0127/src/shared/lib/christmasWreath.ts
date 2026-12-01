/**
 * 크리스마스 리스 그림 — 잎(타원)과 빨간 열매만 (HJ 2026-12-01 E2 시안, 매듭은 뺌)
 *
 * 오늘의 문장 화면(SentenceBook, React SVG)과 공유 이미지(satori, data URI)가 같은 모양을 쓰도록
 * 좌표 계산은 여기 한 곳에 둔다. 그림 파일이 아니라 계산이라 새 이미지 요청이 없다(LCP 영향 X).
 *
 * 평면 단색 — 그라데이션·3D 는 page0127. 그림 문법이 아니다(당근도 평면).
 * 잎 초록은 당근 잎(#2f8f4e)과 같은 계열, 열매는 연말 응원 카드 리본 빨강(#d64554).
 */
export const WREATH_VIEWBOX = 240;

export type WreathLeaf = {
  cx: number;
  cy: number;
  rotate: number;
  fill: string;
};

export type WreathBerry = { cx: number; cy: number; r: number; fill: string };

const LEAF_GREENS = ['#2f8f4e', '#277a42', '#38a05a'] as const;
const LEAF = { rx: 10, ry: 4.2 } as const;
const CENTER = WREATH_VIEWBOX / 2;
const RADIUS = 98;
const LAYERS = 4;
const LEAVES_PER_LAYER = 46;
const BERRY_CLUSTERS = 9;

/** 늘 같은 모양이 나오게 — 고정 씨앗 난수(서버·브라우저가 같은 그림을 그린다 → 하이드레이션 불일치 X) */
const seeded = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

const round = (n: number) => Math.round(n * 10) / 10;

const build = () => {
  const rnd = seeded(7);
  const leaves: WreathLeaf[] = [];
  for (let layer = 0; layer < LAYERS; layer += 1) {
    for (let i = 0; i < LEAVES_PER_LAYER; i += 1) {
      const a =
        (i / LEAVES_PER_LAYER) * Math.PI * 2 + layer * 0.06 + rnd() * 0.05;
      const r = RADIUS + (layer - 1.5) * 6.5 + (rnd() - 0.5) * 4;
      const cx = CENTER + Math.cos(a) * r;
      const cy = CENTER + Math.sin(a) * r;
      const rotate =
        (a * 180) / Math.PI + 90 + (layer - 1.5) * 24 + (rnd() - 0.5) * 20;
      leaves.push({
        cx: round(cx),
        cy: round(cy),
        rotate: round(rotate),
        fill: LEAF_GREENS[(i + layer) % LEAF_GREENS.length],
      });
    }
  }
  const berries: WreathBerry[] = [];
  for (let k = 0; k < BERRY_CLUSTERS; k += 1) {
    const a = (k / BERRY_CLUSTERS) * Math.PI * 2 + 0.3;
    const x = CENTER + Math.cos(a) * RADIUS;
    const y = CENTER + Math.sin(a) * RADIUS;
    berries.push(
      { cx: round(x - 3), cy: round(y), r: 4, fill: '#d64554' },
      { cx: round(x + 3), cy: round(y + 2), r: 3.5, fill: '#c23a49' }
    );
  }
  return { leaves, berries };
};

export const WREATH = build();

export const WREATH_LEAF = LEAF;

/** satori(공유 이미지)용 — <img src> 에 바로 넣는 SVG data URI */
export const wreathDataUri = () => {
  const leaves = WREATH.leaves
    .map(
      (l) =>
        `<ellipse cx="${l.cx}" cy="${l.cy}" rx="${LEAF.rx}" ry="${LEAF.ry}" transform="rotate(${l.rotate} ${l.cx} ${l.cy})" fill="${l.fill}"/>`
    )
    .join('');
  const berries = WREATH.berries
    .map(
      (b) => `<circle cx="${b.cx}" cy="${b.cy}" r="${b.r}" fill="${b.fill}"/>`
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WREATH_VIEWBOX} ${WREATH_VIEWBOX}">${leaves}${berries}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
