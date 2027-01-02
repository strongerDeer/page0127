'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/shared/config/supabase/server';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

/**
 * 테스트 기록 공개/비공개 바꾸기 (Server Action, HJ 12/3 "공개/비공개 선택할 수 있게").
 * 기본은 비공개. DB 도 is_public 한 칸만 바꿀 수 있게 열 단위 권한으로 막아 두었다.
 * user_id 를 같이 걸어 남의 줄 id 를 보내도 0줄이 바뀐다(RLS 와 이중으로).
 */
export const setTasteTestResultPublicAction = async (
  id: string,
  isPublic: boolean
): Promise<{ ok: boolean }> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || isDemoUser(user)) return { ok: false };

  const { data, error } = await supabase
    .from('taste_test_results')
    .update({ is_public: isPublic })
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id');
  if (error) {
    console.error('성향 테스트 공개 설정 실패:', error.message);
    return { ok: false };
  }
  if (data?.length !== 1) return { ok: false };

  const { data: profile } = await supabase
    .from('profiles')
    .select('username')
    .eq('id', user.id)
    .maybeSingle();
  if (profile?.username) {
    revalidatePath(`/${encodeURIComponent(profile.username)}`);
  } else {
    revalidatePath('/[username]', 'page');
  }
  return { ok: true };
};
