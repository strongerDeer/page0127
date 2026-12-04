'use server';

import { createClient } from '@/shared/config/supabase/server';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { scoreTasteTest } from '@/entities/taste-test';

import { decodeAnswers, sanitizeEntry } from '../lib/answerParam';

export type SaveTasteTestResult =
  | { saved: true }
  | {
      saved: false;
      reason: 'guest' | 'demo' | 'invalid' | 'duplicate' | 'error';
    };

/**
 * 테스트를 다 풀면 로그인 사용자 기록에 한 줄 쌓기 (Server Action, HJ 12/3 "로그인 사용자는 테스트 기록 저장").
 *
 * - 비로그인은 저장하지 않는다(조용히 guest) — 결과는 지금처럼 주소 ?a= 로만 본다
 * - 타입은 클라이언트가 보낸 값을 믿지 않고 답으로 다시 매긴다 → 기록의 타입·답이 늘 맞는다
 * - 다시 풀 때마다 새 줄(append-only). 지난 결과 목록은 getMyTasteTestResults
 */
export const saveTasteTestResultAction = async (
  answerParam: string,
  entry: string,
  /** 가입 뒤 결과 담기(?claim=1)용 — 같은 답이 이미 기록에 있으면 새 줄을 만들지 않는다.
   *  이미 로그인한 사람이 "내 책장 만들기"를 눌러도(다 풀 때 한 번 저장됨) 두 줄이 되지 않게 */
  options: { skipIfSaved?: boolean } = {}
): Promise<SaveTasteTestResult> => {
  const answers = decodeAnswers(answerParam);
  const score = answers ? scoreTasteTest(answers) : null;
  if (!score) return { saved: false, reason: 'invalid' };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { saved: false, reason: 'guest' };
  // 체험 계정은 DB 에 쓰지 못한다(트리거가 막는다) — 결과 화면은 그대로 본다
  if (isDemoUser(user)) return { saved: false, reason: 'demo' };

  if (options.skipIfSaved) {
    const { data: existing } = await supabase
      .from('taste_test_results')
      .select('id')
      .eq('user_id', user.id)
      .eq('answers', answerParam)
      .limit(1);
    if (existing?.length) return { saved: false, reason: 'duplicate' };
  }

  const { error } = await supabase.from('taste_test_results').insert({
    user_id: user.id,
    type_slug: score.slug,
    answers: answerParam,
    entry: sanitizeEntry(entry),
  });
  if (error) {
    console.error('성향 테스트 기록 저장 실패:', error.message);
    return { saved: false, reason: 'error' };
  }
  return { saved: true };
};
