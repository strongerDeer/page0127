import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import 'server-only';

export type StoryEngagement = { likes: number; comments: number };

/**
 * 글별 좋아요·댓글 수(전체 기간). 가린 댓글은 세지 않는다 — 독자에게 보이는 숫자와 같게.
 *
 * DB 에서 GROUP BY 하지 않고 story_id 만 받아 센다: RPC·마이그레이션이 필요 없고,
 * 좋아요·댓글이 몇천 줄일 때까지는 어드민 한 명이 보는 화면에 충분히 가볍다(getTrends 와 같은 판단).
 * 실패하면 null — 목록은 그대로 보여 준다.
 */
export async function getStoryEngagement(): Promise<Map<
  string,
  StoryEngagement
> | null> {
  await assertAdmin();
  const supabase = createAdminClient();
  const [likes, comments] = await Promise.all([
    supabase.from('story_likes').select('story_id').limit(10000),
    supabase
      .from('story_comments')
      .select('story_id')
      .eq('is_hidden', false)
      .limit(10000),
  ]);
  if (likes.error || comments.error) {
    console.error(
      '[admin] 좋아요·댓글 수 조회 실패:',
      likes.error?.message ?? comments.error?.message
    );
    return null;
  }
  const map = new Map<string, StoryEngagement>();
  const bump = (id: string, key: keyof StoryEngagement) => {
    const cur = map.get(id) ?? { likes: 0, comments: 0 };
    cur[key] += 1;
    map.set(id, cur);
  };
  for (const r of likes.data ?? []) bump(r.story_id as string, 'likes');
  for (const r of comments.data ?? []) bump(r.story_id as string, 'comments');
  return map;
}
