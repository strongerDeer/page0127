import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { coverPageRobots } from '@/shared/lib/seo/coverImageRobots';

import { SentenceOriginTracker } from '@/features/daily-sentence/ui/SentenceOriginTracker';

import { AppShellLayout, getShellUser } from '@/widgets/AppShell';
import { getNewsStamps } from '@/widgets/news-notice/server';

import type { Metadata } from 'next';

// 홈·전체 도서·서재는 책 표지가 주인공이다 — 표지(우리 소유 아님)가 이미지 검색에 뜨지 않게 한다.
// 하위 페이지가 robots 를 따로 주면 이 값이 덮어써지므로 그쪽도 coverPageRobots 로 만든다.
export const metadata: Metadata = {
  robots: coverPageRobots(),
};

/**
 * 공개 페이지 레이아웃 (모두 접근 가능)
 *
 * 학습 포인트:
 * - 접근 제어(리디렉션)는 없다 — 로그인 여부는 GNB 우측 영역만 바꾼다
 * - 로그인 전/후 셸이 같아야 서비스가 하나의 화면 언어를 갖는다
 */
const PublicLayout = async ({
  children,
  modal,
}: {
  children: React.ReactNode;
  /** @modal 칸 — 사이트 안에서 연 /sentence 를 모달로 띄운다(Intercepting Route). 평소엔 비어 있다 */
  modal: React.ReactNode;
}) => {
  const [user, news] = await Promise.all([getCurrentUser(), getNewsStamps()]);

  const shellUser = user ? await getShellUser(user) : null;

  return (
    <AppShellLayout user={shellUser} news={news}>
      {children}
      {modal}
      {/* 오늘의 문장 모달을 닫으면 돌아갈 페이지를 적어 둔다 */}
      <SentenceOriginTracker />
    </AppShellLayout>
  );
};

export default PublicLayout;
