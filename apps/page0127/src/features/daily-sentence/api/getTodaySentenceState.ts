import { createClient } from '@/shared/config/supabase/server';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { toKstDateKey } from '@/shared/lib/date';

import {
  getBookInfoId,
  getDailySentences,
  sentenceBookHref,
} from '@/entities/daily-sentence';
import { getProfile } from '@/entities/profile/api/getProfile';

import type { DailySentence } from '@/entities/daily-sentence';

import 'server-only';

export type TodaySentenceState = {
  memberId: string | null;
  today: DailySentence | null;
  todayBookHref: string | null;
  /** 회원 서재 주소 — 랜딩에서 가입 버튼 대신 "내 서재 캘린더 보기" */
  libraryHref: string | null;
};

/**
 * /sentence 페이지와 모달이 처음 그릴 때 필요한 것 — 누구인지, (회원이면) 오늘 이미 펼친 문장.
 *
 * 비회원은 서버가 알 것이 없다(오늘 결과는 그 브라우저에만 있다) → 닫힌 책으로 시작해 브라우저가 이어 받는다.
 * 회원은 한국 시간 기준 오늘 뽑은 문장만 읽는다.
 */
export const getTodaySentenceState = async (): Promise<TodaySentenceState> => {
  const user = await getCurrentUser();
  if (!user)
    return {
      memberId: null,
      today: null,
      todayBookHref: null,
      libraryHref: null,
    };

  const supabase = await createClient();
  const todayKey = toKstDateKey(new Date());
  const [draws, profile] = await Promise.all([
    getDailySentences(supabase, user.id, { from: todayKey, to: todayKey }),
    getProfile(user.id),
  ]);
  const today = draws.find((draw) => draw.draw_date === todayKey) ?? null;
  const todayBookHref = today
    ? sentenceBookHref(today, await getBookInfoId(supabase, today.isbn))
    : null;

  return {
    memberId: user.id,
    today,
    todayBookHref,
    libraryHref: profile?.username
      ? `/${profile.username}?section=stats#reading-calendar`
      : null,
  };
};
