'use client';

import {
  DEFAULT_SPINE_COLOR,
  spineInk,
  titleCells,
} from '../model/spinePresentation';
import { useShelfImage } from './useShelfImage';

type Props = {
  title: string;
  color?: string;
  cover?: string | null;
  coverFallback?: string | null;
  w: number;
  h: number;
  x?: number;
  y?: number;
  className?: string;
};

/** 서재 종류와 무관하게 같은 제본 위에 조판한다. 아래 숫자는 높이 1000 기준. */
export const TitleSpine = ({
  title,
  color: initialColor,
  cover,
  coverFallback,
  w,
  h,
  x = 0,
  y = 0,
  className,
}: Props) => {
  const { ref, result } = useShelfImage<SVGSVGElement>(
    'cover',
    initialColor ? null : cover,
    coverFallback
  );
  const color =
    initialColor ?? (typeof result === 'string' ? result : DEFAULT_SPINE_COLOR);
  const width = Math.round(((1000 * w) / h) * 10) / 10;
  const cx = width / 2;
  const ink = spineInk(color);
  const cells = titleCells(title.trim().replace(/\s+/gu, ' '));
  const advance = (s: string) => (s === ' ' ? 0.48 : 1.13);
  const units = cells.reduce((n, c) => n + advance(c), 0);
  // 상단 배지와 하단 장식에 겹치지 않도록 긴 제목만 조금 더 작게 쓴다.
  const size = Math.min(
    52,
    width * 0.63,
    Math.max(44, 660 / Math.max(1, units))
  );
  const shown: string[] = [];
  let length = 0;
  for (const cell of cells) {
    if ((length + advance(cell)) * size > 660) {
      if (shown.length) shown[shown.length - 1] = '…';
      break;
    }
    shown.push(cell);
    length += advance(cell);
  }
  let cursor = 475 - (length * size) / 2;
  const line = Math.min(4, width * 0.045);
  return (
    <svg
      ref={ref}
      className={className}
      data-fallback-spine=''
      x={x}
      y={y}
      width={w}
      height={h}
      viewBox={`0 0 ${width} 1000`}
      role='img'
      aria-label={title}
      pointerEvents='none'
    >
      <rect width={width} height={1000} fill={color} />
      {/* 제본 홈과 표지 접힘선. 양쪽 선반에서 공통 입체 효과가 위에 덮인다. */}
      <path
        d={`M${width * 0.09} 0v1000 M${width * 0.94} 0v1000`}
        stroke='#291a10'
        strokeOpacity={0.17}
        strokeWidth={line}
      />
      <path
        d={`M${width * 0.09 + line} 0v1000`}
        stroke='#fff'
        strokeOpacity={0.19}
        strokeWidth={line}
      />
      <text
        x={cx}
        dominantBaseline='central'
        textAnchor='middle'
        fontFamily={
          '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif'
        }
        fontSize={size}
        fontWeight={600}
        fill={ink}
      >
        {shown.map((cell, i) => {
          const step = advance(cell) * size;
          const center = cursor + step / 2;
          cursor += step;
          return (
            <tspan key={i} x={cx} y={center}>
              {cell}
            </tspan>
          );
        })}
      </text>
      <path
        d={`M${width * 0.24} 917h${width * 0.52} M${width * 0.24} 932h${width * 0.52}`}
        stroke={ink}
        strokeOpacity={0.44}
        strokeWidth={line}
      />
    </svg>
  );
};
