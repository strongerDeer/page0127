/**
 * 책 아래 띠지 넘기기 버튼 자리의 표시(속성 이름).
 *
 * 왜 따로 두나(2026-12-01): 처음엔 BeltCarousel.tsx('use client')에서 export 했는데,
 * 서버 컴포넌트(AboutHero)가 'use client' 파일의 값을 가져오면 문자열이 아니라
 * "클라이언트 참조"가 온다. 그래서 운영 빌드에서 이 속성이 HTML 에 안 찍혔고,
 * 버튼이 자리를 못 찾아 안 보였다(테스트·Storybook 은 경계가 없어 통과했다).
 * 서버·클라이언트 양쪽이 쓰는 상수는 'use client' 가 없는 파일에 둔다.
 */
export const BELT_CONTROLS_SLOT = 'data-belt-controls';
