/**
 * 404·빈 서재에 쓰는 책등 그림 — 선반 위 책등 사이에 한 칸이 비어 있다.
 *
 * 이미지 파일이 아니라 인라인 SVG 인 이유:
 * - 색을 currentColor·테마 토큰으로 받아 다크 모드에서 따로 그릴 필요가 없다
 * - 요청이 하나 더 생기지 않는다(404 는 처음 들어온 사람이 보는 화면이라 가벼워야 한다)
 *
 * 민트는 큰 면에 쓰지 않는다(점 하나만) — 브랜드 규칙.
 */
export const MissingSpineArt = ({ className }: { className?: string }) => (
  <svg
    viewBox='0 0 160 96'
    aria-hidden='true'
    focusable='false'
    className={className}
  >
    {/* 책등 — 높이·폭을 조금씩 달리해 실제 선반처럼 보이게 */}
    <rect
      x='22'
      y='22'
      width='16'
      height='62'
      rx='2'
      className='fill-primary/80'
    />
    <rect
      x='40'
      y='30'
      width='12'
      height='54'
      rx='2'
      className='fill-muted-foreground/40'
    />
    <rect
      x='54'
      y='16'
      width='18'
      height='68'
      rx='2'
      className='fill-primary/50'
    />
    {/* 비어 있는 한 칸 — 점선 테두리만 */}
    <rect
      x='76'
      y='26'
      width='16'
      height='58'
      rx='2'
      fill='none'
      strokeDasharray='4 3'
      strokeWidth='1.5'
      className='stroke-muted-foreground/60'
    />
    <circle cx='84' cy='18' r='3' className='fill-mint' />
    <rect
      x='96'
      y='28'
      width='14'
      height='56'
      rx='2'
      className='fill-muted-foreground/30'
    />
    {/* 기울어진 마지막 책 */}
    <rect
      x='114'
      y='26'
      width='14'
      height='58'
      rx='2'
      transform='rotate(12 121 84)'
      className='fill-primary/30'
    />
    {/* 선반 */}
    <rect x='12' y='84' width='136' height='4' rx='2' className='fill-border' />
  </svg>
);
