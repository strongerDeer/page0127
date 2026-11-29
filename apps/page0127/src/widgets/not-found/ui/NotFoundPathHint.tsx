'use client';

import { usePathname } from 'next/navigation';

/** 아이디 규칙(entities/profile/model/username.ts)과 같은 글자만 — 대문자는 주소창 입력에서 흔해 같이 본다 */
const USERNAME_LIKE = /^[a-z0-9_]+$/i;

/**
 * 서재 주소 오타 안내 한 줄.
 *
 * 왜 클라이언트 컴포넌트인가:
 * not-found.tsx 는 params 를 받지 못한다. 없는 서재(/아이디)든 없는 페이지(/아무거나)든
 * 같은 파일이 그린다. 서버에서 주소를 알려면 proxy 에서 헤더를 심어야 하는데,
 * 안내 한 줄을 위해 모든 요청에 헤더를 더하는 건 과하다 → 브라우저에서 usePathname 으로 본다.
 *
 * 한 칸짜리 주소(/xxx)이고 아이디처럼 생겼을 때만 보인다. /about 같은 실제 페이지는
 * 애초에 404 가 아니므로 여기 오지 않는다.
 */
export const NotFoundPathHint = () => {
  const pathname = usePathname() ?? '';
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length !== 1) return null;

  const id = decodeURIComponent(segments[0] ?? '');
  if (!USERNAME_LIKE.test(id)) return null;

  return (
    <p className='text-sm text-muted-foreground'>
      친구 서재 주소라면{' '}
      <strong className='font-medium text-foreground'>@{id}</strong> 철자를 한
      번 확인해 보세요.
    </p>
  );
};
