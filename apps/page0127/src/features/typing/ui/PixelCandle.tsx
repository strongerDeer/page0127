/**
 * 도트 촛불 — 크리스마스 캐럴 필사에서 캐릭터 그림이 오기 전 자리를 지킨다(2026-12-01).
 * 그림 파일 없이 SVG 사각형만(LCP·전송량 영향 없음). 불꽃은 CSS 로 살짝 흔들린다(움직임 줄이기면 멈춤).
 */
/** [x, y, 너비, 높이, 색] — 16×16 칸. 공유 그림(OG)도 같은 좌표로 그린다 */
export const CANDLE_PIXELS: [number, number, number, number, string][] = [
  // 불꽃
  [7, 1, 2, 1, '#fff3c4'],
  [6, 2, 4, 2, '#f6c453'],
  [7, 3, 2, 2, '#fff3c4'],
  [6, 4, 4, 1, '#e2902f'],
  // 심지
  [7, 5, 2, 1, '#3a2a1a'],
  // 초
  [5, 6, 6, 6, '#f4ead2'],
  [5, 6, 1, 6, '#d9cba8'],
  [9, 7, 1, 2, '#e8dcbc'],
  // 받침
  [3, 12, 10, 1, '#c9973b'],
  [2, 13, 12, 1, '#a8782a'],
  [4, 14, 8, 1, '#7d5a1f'],
];

export const PixelCandle = ({ className }: { className?: string }) => (
  <svg
    viewBox='0 0 16 16'
    width={150}
    height={150}
    shapeRendering='crispEdges'
    aria-hidden
    className={className}
  >
    {CANDLE_PIXELS.map(([x, y, w, h, fill], i) => (
      <rect
        key={i}
        x={x}
        y={y}
        width={w}
        height={h}
        fill={fill}
        data-flame={i < 4 || undefined}
      />
    ))}
  </svg>
);
