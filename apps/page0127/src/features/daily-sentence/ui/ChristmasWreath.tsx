import {
  WREATH,
  WREATH_LEAF,
  WREATH_VIEWBOX,
} from '@/shared/lib/christmasWreath';

/**
 * 책 뒤 크리스마스 리스 (HJ 2026-12-01 E2) — 잎과 빨간 열매만, 매듭은 없다.
 * 좌표는 공유 이미지와 같은 계산(shared/lib/christmasWreath)을 쓴다.
 */
export const ChristmasWreath = ({ className }: { className?: string }) => (
  <svg
    className={className}
    viewBox={`0 0 ${WREATH_VIEWBOX} ${WREATH_VIEWBOX}`}
    aria-hidden
    focusable='false'
  >
    {WREATH.leaves.map((leaf, i) => (
      <ellipse
        key={i}
        cx={leaf.cx}
        cy={leaf.cy}
        rx={WREATH_LEAF.rx}
        ry={WREATH_LEAF.ry}
        transform={`rotate(${leaf.rotate} ${leaf.cx} ${leaf.cy})`}
        fill={leaf.fill}
      />
    ))}
    {WREATH.berries.map((berry, i) => (
      <circle
        key={i}
        cx={berry.cx}
        cy={berry.cy}
        r={berry.r}
        fill={berry.fill}
      />
    ))}
  </svg>
);
