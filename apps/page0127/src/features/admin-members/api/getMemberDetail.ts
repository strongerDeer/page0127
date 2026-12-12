import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import { toKstDateKey } from '@/shared/lib/date';

import {
  maskEmail,
  RECENT_VISIT_DAYS,
  visitWindowStart,
} from '../lib/memberStats';
import { isCurrentlySuspended } from '../lib/suspension';

export type AdminActionLog = {
  id: string;
  adminEmail: string;
  action: string;
  reason: string | null;
  createdAt: string;
};

export type MemberDetail = {
  id: string;
  /** 원문은 싣지 않는다 — RevealEmail 버튼(열람 기록 남김)으로만 받는다 */
  maskedEmail: string | null;
  nickname: string | null;
  username: string | null;
  createdAt: string;
  bookCount: number;
  aiUsageCount: number;
  suspended: boolean;
  suspendedUntil: string | null;
  provider: string | null;
  lastSignInAt: string | null;
  /** 최근 7일의 날짜별 첫 접속 시각. 조회 실패 시 null */
  recentFirstVisits: string[] | null;
  /** 체험 계정(is_demo) — 시드 스크립트가 켜며 어드민에서 바꾸지 않는다 */
  isDemo: boolean;
  /** 운영자 테스트 계정(is_test) — 회원 수·지표·탈퇴 기록에서 빠진다 */
  isTest: boolean;
  /** 이 회원에 대한 최근 관리자 행위(정지·해제·이메일 열람) */
  recentActions: AdminActionLog[];
};

export async function getMemberDetail(
  id: string
): Promise<MemberDetail | null> {
  await assertAdmin();
  const supabase = createAdminClient();

  const { data: p, error } = await supabase
    .from('profiles')
    .select(
      'id, email, nickname, username, created_at, status, suspended_until, is_demo, is_test'
    )
    .eq('id', id)
    .single();
  // PGRST116 = 행 없음(존재하지 않는 회원) — 정상 케이스라 로그하지 않는다.
  if (error && error.code !== 'PGRST116')
    console.error('[admin] 회원 상세 조회 실패:', error.message);
  if (!p) return null;

  const now = new Date();
  const [books, usage, authUser, actions, visits] = await Promise.all([
    supabase
      .from('books')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', id),
    supabase
      .from('ai_usage_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', id),
    supabase.auth.admin.getUserById(id),
    supabase
      .from('admin_actions')
      .select('id, admin_email, action, reason, created_at')
      .eq('target_user_id', id)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('user_daily_visits')
      .select('first_visit_at')
      .eq('user_id', id)
      .gte('visit_date', visitWindowStart(now, RECENT_VISIT_DAYS))
      .lte('visit_date', toKstDateKey(now))
      .order('visit_date', { ascending: false }),
  ]);
  if (books.error)
    console.error('[admin] 상세 등록 책 수 조회 실패:', books.error.message);
  if (usage.error)
    console.error('[admin] 상세 AI 사용 조회 실패:', usage.error.message);
  if (authUser.error)
    console.error('[admin] 상세 Auth 조회 실패:', authUser.error.message);
  if (actions.error)
    console.error('[admin] 상세 관리 기록 조회 실패:', actions.error.message);
  if (visits.error)
    console.error('[admin] 상세 방문 기록 조회 실패:', visits.error.message);

  const provider = authUser.data.user?.app_metadata.provider;

  return {
    id: p.id,
    maskedEmail: maskEmail(p.email),
    nickname: p.nickname,
    username: p.username,
    createdAt: p.created_at,
    bookCount: books.count ?? 0,
    aiUsageCount: usage.count ?? 0,
    suspended: isCurrentlySuspended(p.status, p.suspended_until, now),
    suspendedUntil: p.suspended_until,
    provider: typeof provider === 'string' ? provider : null,
    lastSignInAt: authUser.data.user?.last_sign_in_at ?? null,
    recentFirstVisits:
      visits.data?.map((visit) => visit.first_visit_at) ?? null,
    isDemo: p.is_demo === true,
    isTest: p.is_test === true,
    recentActions: (actions.data ?? []).map((a) => ({
      id: a.id,
      adminEmail: a.admin_email,
      action: a.action,
      reason: a.reason,
      createdAt: a.created_at,
    })),
  };
}
