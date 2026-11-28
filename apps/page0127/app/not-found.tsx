import { ClientAppShellLayout } from '@/widgets/AppShell';
import { getNewsStamps } from '@/widgets/news-notice/server';
import { PageNotFound } from '@/widgets/not-found';

import type { Metadata } from 'next';

/**
 * 404 Not Found 페이지 (Next.js 파일 규칙)
 *
 * 학습 포인트:
 * - notFound() 를 부르거나 없는 주소로 들어오면 가장 가까운 not-found.tsx 가 그린다
 * - notFound() 는 **던진 곳 위의 레이아웃은 그대로 둔 채** 가장 가까운 not-found 를 그린다.
 *   (public)/[username] 에서 던지면 (public) 레이아웃(GNB) 안에 루트 not-found 가 들어간다 →
 *   여기서 셸을 또 씌우면 GNB 가 두 번 나온다(2026-11-29 로컬 캡처로 확인).
 *   그래서 셸이 있는 그룹((public)·(protected)·(static))은 각자 not-found 를 두고 셸 없이 본문만 그린다.
 * - 이 루트 파일은 어느 라우트에도 안 맞는 주소(/a/b/c)와 셸 없는 그룹용이라 직접 셸로 감싼다
 * - 루트 not-found 만 metadata 를 내보낼 수 있다 — 탭 제목이 홈 제목으로 남지 않게
 *
 * 공유 링크로 처음 들어온 사람이 가장 자주 만나는 화면이다(지워진 책, 오타 난 서재 주소).
 * 그래서 막다른 길 대신 page0127. 메뉴와 "전체 도서"로 이어 준다.
 */
export const metadata: Metadata = {
  title: '찾을 수 없는 페이지 | page0127.',
};

const NotFound = async () => {
  // 로그인은 서버에서 읽지 않는다(쿠키 X). 루트 not-found 는 모든 페이지의 경계로 함께 그려져서,
  // 여기서 cookies() 를 부르면 ISR 페이지(/books/info 등)가 실행 중 dynamic 으로 바뀌며 깨진다
  // (2026-11-29 CI e2e "Page changed from static to dynamic at runtime … reason: cookies").
  // (static) 레이아웃과 같은 클라이언트 셸을 쓴다 — 로그인 모양은 브라우저에서 채운다.
  const news = await getNewsStamps();

  return (
    <ClientAppShellLayout news={news}>
      <PageNotFound />
    </ClientAppShellLayout>
  );
};

export default NotFound;
