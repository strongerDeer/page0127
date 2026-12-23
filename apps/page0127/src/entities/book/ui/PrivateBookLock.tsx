/** 책등·표지의 아래쪽 중앙에 표시한다. 누운 책은 왼쪽이 책의 밑면이다. */
export function bookLockBox(width: number, height: number, minSize = 0) {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  const size = Math.min(short * 0.85, Math.max(minSize, long * 0.08));
  const center = (short - size) / 2;
  const inset = long * 0.045;
  return width > height
    ? { left: inset, top: center, size }
    : { left: center, top: height - inset - size, size };
}

/** 같은 도안을 HTML 책장과 서재 SVG, 저장 영상에 쓴다. 바탕 없이 선만 밝게 둘러준다. */
export const PrivateBookLock = ({
  x = 0, y = 0, width, height, masked = false, className, minSize,
}: {
  x?: number;
  y?: number;
  width: number;
  height: number;
  masked?: boolean;
  className?: string;
  /** 영상 하단처럼 작게 축소되는 표지에서만 사용한다. */
  minSize?: number;
}) => {
  const { left, top, size } = bookLockBox(width, height, minSize);
  return (
    <svg
      data-private-lock={masked ? 'masked' : 'owner'}
      aria-hidden='true'
      pointerEvents='none'
      className={className}
      style={className ? { top } : undefined}
      x={x + left} y={y + top} width={size} height={size}
      viewBox='-2 -2 20 20'
      fill='#302d2b'
    >
      <path d='M4.5 8V5a3.5 3.5 0 0 1 7 0v3' fill='none' stroke='#fff' strokeWidth='4.5' />
      <path d='M4.5 8V5a3.5 3.5 0 0 1 7 0v3' fill='none' stroke='#302d2b' strokeWidth='2.2' />
      <rect x='2' y='6.5' width='12' height='9' rx='2' stroke='#fff' strokeWidth='1.2' />
      <circle cx='8' cy='10.5' r='1.35' fill='#fff' />
    </svg>
  );
};
