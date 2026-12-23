/** 화면과 영상의 SVG에 그대로 들어가는 자물쇠. 원본 그림 위에는 밝은 바탕을 댄다. */
export const PrivateBookLock = ({
  x, y, size, masked = false,
}: {
  x: number;
  y: number;
  size: number;
  masked?: boolean;
}) => (
  <svg
    data-private-lock={masked ? 'masked' : 'owner'}
    aria-hidden='true'
    pointerEvents='none'
    x={x} y={y} width={size} height={size}
    viewBox={masked ? '0 0 16 16' : '-3 -3 22 22'}
    fill='#403a37'
  >
    {!masked && <rect x={-3} y={-3} width={22} height={22} rx={5} fill='#fff6e8' />}
    <path d='M4.5 8V5a3.5 3.5 0 0 1 7 0v3' fill='none' stroke='#403a37' strokeWidth='2' />
    <rect x='2' y='6.5' width='12' height='9' rx='2' />
    <circle cx='8' cy='10.5' r='1.3' fill='#f8ebd7' />
  </svg>
);
