/**
 * 홈 책 무대의 종이 노이즈 — 캔버스에 한 번 그려 둔다.
 *
 * 처음엔 무대 ::after 의 background-image(SVG data URI)였는데, 브라우저가 이 배경을
 * "가장 큰 이미지"로 세서 LCP 가 책 모드가 켜지는 시점(모바일 실측 3.6~4.0초)으로 밀렸다.
 * 캔버스는 LCP 후보가 아니라서, 같은 SVG 를 캔버스 무늬(pattern)로 깔면 모양은 그대로이고
 * LCP 는 표지 글자(1.2~1.7초)로 돌아온다.
 *
 * 두 겹: 큰 얼룩(900px 타일) 위에 잔점(240px 타일) — CSS 여러 배경과 같은 순서.
 */
const SPECKS = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='p'><feTurbulence type='fractalNoise' baseFrequency='.95' numOctaves='2' seed='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer><feFuncR type='linear' slope='2.4' intercept='-.7'/><feFuncG type='linear' slope='2.4' intercept='-.7'/><feFuncB type='linear' slope='2.4' intercept='-.7'/></feComponentTransfer></filter><rect width='100%' height='100%' filter='url(#p)'/></svg>`;
const CLOUDS = `<svg xmlns='http://www.w3.org/2000/svg' width='900' height='900'><filter id='p'><feTurbulence type='fractalNoise' baseFrequency='.012' numOctaves='3' seed='11' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#p)'/></svg>`;

// 아래 겹부터
export const NOISE_LAYERS = [
  { svg: CLOUDS, size: 900, rasterSize: 180 },
  { svg: SPECKS, size: 240, rasterSize: null },
] as const;

type Tile = { img: HTMLImageElement; size: number; rasterSize: number | null };

let tiles: Promise<Tile[]> | null = null;

// 타일 이미지는 문서에 붙이지 않는다(문서 밖 이미지는 LCP 후보가 아니다). 한 번만 디코드한다
const loadTiles = () =>
  (tiles ??= Promise.all(
    NOISE_LAYERS.map(async ({ svg, size, rasterSize }) => {
      const img = new Image();
      img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      await img.decode();
      return { img, size, rasterSize };
    })
  ));

/**
 * 캔버스를 W×H(CSS px)로 맞추고 노이즈를 깐다. 같은 크기로 다시 부르면 그리지 않는다.
 * 잔점은 화면 배율(dpr)로 그리고 저주파 얼룩만 작은 타일을 확대한다.
 */
export const paintPaperNoise = async (
  cv: HTMLCanvasElement,
  W: number,
  H: number,
  dpr: number
) => {
  const w = Math.round(W * dpr);
  const h = Math.round(H * dpr);
  const isPaintedAtSize = () =>
    cv.hasAttribute('data-paper-ready') && cv.width === w && cv.height === h;
  if (!w || !h || isPaintedAtSize()) return;
  const loaded = await loadTiles().catch(() => null);
  if (!loaded || !cv.isConnected || isPaintedAtSize()) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  cv.width = w;
  cv.height = h;
  cv.style.width = `${W}px`;
  cv.style.height = `${H}px`;
  let painted = false;
  for (const { img, size, rasterSize } of loaded) {
    // 큰 얼룩의 가장 촘촘한 주기도 약 21 CSS px다. 5px마다 한 점으로도
    // 주기당 네 점이 남는다. 잔점은 화면 배율로 그려 선명도를 유지한다.
    const period = Math.round(size * dpr);
    const s = rasterSize ?? period;
    const tile = document.createElement('canvas');
    tile.width = s;
    tile.height = s;
    tile.getContext('2d')?.drawImage(img, 0, 0, s, s);
    const pattern = ctx.createPattern(tile, 'repeat');
    if (!pattern) continue;
    if (s !== period) {
      pattern.setTransform(new DOMMatrix().scale(period / s));
    }
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
    painted = true;
  }
  if (painted) cv.toggleAttribute('data-paper-ready', true);
};
