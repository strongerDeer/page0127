import { toSafeRedirect } from './safeRedirect';

const BOOK_DETAIL =
  /^\/books\/info\/[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

export const bookLoginHref = (pathname: string) =>
  BOOK_DETAIL.test(pathname)
    ? `/login?redirect=${encodeURIComponent(pathname)}`
    : '/login';

// 안내 문구와 취소 목적지는 허용한 경로에서만 만든다. 원래 next는 인증과 재시도에 그대로 쓴다.
export function loginContext(next?: string | null) {
  const safe = toSafeRedirect(next);
  if (!safe) return null;
  const { pathname, searchParams } = new URL(safe, 'https://internal.invalid');
  if (BOOK_DETAIL.test(pathname)) {
    return {
      title: '책 정보로 이어가기',
      description: '로그인하면 보고 있던 책으로 돌아가요.',
      back: pathname,
      backLabel: '책 정보로 돌아가기',
    };
  }
  if (pathname === '/books/add' && searchParams.get('isbn')) {
    const title = searchParams.get('title')?.trim().slice(0, 100);
    const id = searchParams.get('fromBook');
    const detail = id && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id);
    return {
      title: title ? `『${title}』` : '읽은 책 기록하기',
      description:
        '로그인하면 이 책의 기록 화면이 열려요. 별점과 읽은 날짜를 남겨 보세요.',
      back: detail ? `/books/info/${id}` : '/books/all',
      backLabel: detail ? '책 정보로 돌아가기' : '전체 도서로 돌아가기',
    };
  }
  if (pathname === '/books/add')
    return {
      title: '책 등록',
      description: '로그인하면 바로 책을 등록할 수 있어요.',
      back: '/books/discover',
      backLabel: '둘러보기로 돌아가기',
    };
  if (
    (pathname === '/typing/little-prince' ||
      pathname === '/typing/christmas-carol') &&
    ['full', 'famous', 'chapter', 'continue'].includes(
      searchParams.get('resume') ?? ''
    )
  ) {
    return {
      title: pathname.endsWith('little-prince')
        ? '『어린 왕자』 필사'
        : '『크리스마스 캐럴』 필사',
      description:
        '로그인하면 필사 창으로 돌아가요. 다 쓴 쪽은 내 계정에 남아요.',
      back: safe,
      backLabel: '로그인 없이 이어 쓰기',
    };
  }
  return null;
}
