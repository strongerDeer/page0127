import { getAdminNavBadges } from '../api/getAdminNavBadges';
import { timeAdminStep } from '../lib/adminTiming';
import { AdminNav } from './AdminNav';

/**
 * 배지 숫자까지 채운 메뉴 — 어드민 레이아웃이 <Suspense> 안에 넣는다.
 *
 * 왜 따로 떼었나(2026-12-08): 레이아웃이 배지 조회(DB 왕복 2단)를 await 하면
 * 그동안 HTML 이 한 바이트도 안 나가 주소창으로 처음 들어올 때 흰 화면이 오래 갔다.
 * admin/loading.tsx 는 레이아웃 "안쪽"(page)만 감싸서 이 대기를 못 가린다.
 * 이 컴포넌트만 기다리게 하면 메뉴(배지 없이)·본문 스켈레톤이 먼저 뜨고 숫자는 뒤에 채워진다.
 */
export const AdminNavWithBadges = async () => {
  const badges = await timeAdminStep('nav-badges', getAdminNavBadges).catch(
    (e: unknown) => {
      console.error('[admin] 메뉴 배지 조회 실패:', e);
      return {};
    }
  );
  return <AdminNav badges={badges} />;
};
