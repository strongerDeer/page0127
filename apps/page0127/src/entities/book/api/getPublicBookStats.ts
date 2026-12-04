import { summarizeBookStats } from '../model/bookStats';

import type { BookStats, CompletedBookRow } from '../model/bookStats';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * 공개 완독 통계 — 책 정보 페이지(별점 줄·메타 설명)와 공유 카드(OG)가 같이 쓴다.
 *
 * 두 곳이 각자 세면 카드엔 "2명이 완독", 눌러 들어간 화면엔 "1명"처럼 갈라진다.
 * 기준은 한 곳: 같은 isbn + status='completed' + is_public=true, 사람 단위(model/bookStats.ts).
 *
 * - is_public 을 명시하는 이유: RLS 는 익명 방문자만 걸러준다. 로그인 클라이언트로 부르면
 *   자기 비공개 기록이 섞인다. "이 책을 몇 명이 완독했나"는 누가 보든 같아야 한다.
 * - status 를 별점 쪽에도 거는 이유: 별점 모집단이 완독보다 넓으면 "(12) · 8명이 완독"처럼
 *   괄호 숫자가 완독 수를 넘는다(등록 폼이 '읽는 중'으로 되돌릴 때 rating 을 지우지 않는다).
 * - updated_at 내림차순: 회독한 사람은 가장 최근 기록의 별점을 쓴다.
 *
 * 실패하면 0 으로 채우고 error 를 함께 돌려준다 — 부르는 쪽이 로그를 남긴다.
 * (앱에 Supabase 생성 타입이 없어 tsc 가 스키마 어긋남을 못 잡는다. 런타임 error 가 유일한 신호다)
 */
export const getPublicBookStats = async (
  supabase: SupabaseClient,
  isbn: string
): Promise<BookStats & { error: string | null }> => {
  const { data, error } = await supabase
    .from('books')
    .select('user_id, rating')
    .eq('isbn', isbn)
    .eq('status', 'completed')
    .eq('is_public', true)
    .order('updated_at', { ascending: false });

  return {
    ...summarizeBookStats((data ?? []) as CompletedBookRow[]),
    error: error?.message ?? null,
  };
};
