import { createClient } from '@/shared/config/supabase/server';

import { buildActivityItems } from './buildActivityItems';

import type { Activity } from '@/entities/activity';

// 서버 첫 화면과 추가 페이지가 똑같은 정렬·공개 범위·댓글 트리를 사용한다.
// 인증된 요청의 쿠키와 RLS를 사용하고 사용자별 결과를 서버에 캐시하지 않는다.
export async function readActivityFeed(
  userId: string,
  limit: number,
  offset: number
): Promise<Activity[]> {
  const supabase = await createClient();
  // 팔로잉한 사용자 목록 조회
  const { data: followingList, error: followError } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', userId);

  if (followError) throw followError;

  // 팔로잉한 사용자 ID + 본인 ID 포함
  const followingIds = followingList?.map((f) => f.following_id) || [];
  const userIdsToShow = [...followingIds, userId]; // 본인 활동도 포함

  // 팔로잉한 사용자들 + 본인의 활동 — 책마다 최신 1건만(뷰가 DISTINCT ON 처리)
  const { data: activities, error } = await supabase
    .from('book_latest_activities')
    .select(
      `
        id,
        user_id,
        activity_type,
        book_id,
        content,
        created_at
      `
    )
    .in('user_id', userIdsToShow)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw error;

  if (!activities || activities.length === 0) {
    return [];
  }

  // 화면에 뜬 책들에 대해서만 배치 조회한다.
  // 중복 제거로 최신 활동 1건만 남았으므로, 접힌 맥락(이벤트 요약)은 따로 받아온다.
  const userIds = [...new Set(activities.map((a) => a.user_id))];
  const bookIds = [...new Set(activities.map((a) => a.book_id))];

  const results = await Promise.all([
    supabase
      .from('profiles')
      .select('id, nickname, username, photo_url')
      .in('id', userIds),
    supabase
      .from('books')
      .select(
        'id, title, author, cover_image, provider_item_id, status, rating, is_life_book, one_line_review'
      )
      .in('id', bookIds),
    supabase
      .from('book_record_likes')
      .select('book_id, user_id')
      .in('book_id', bookIds),
    // 피드는 댓글을 펼친 채 보여 준다 — 카드마다 /comments 를 부르지 않게 본문까지 한 번에 받는다
    supabase
      .from('book_comments')
      .select(
        'id, book_id, user_id, parent_comment_id, content, created_at, updated_at'
      )
      .in('book_id', bookIds)
      .order('created_at', { ascending: true }),
    // 열람 시각은 내 것만 본다(RLS 도 본인 행만 허용한다)
    supabase
      .from('book_thread_reads')
      .select('book_id, last_read_at')
      .eq('user_id', userId)
      .in('book_id', bookIds),
    supabase
      .from('activities')
      .select('book_id, activity_type, created_at')
      .in('book_id', bookIds),
  ]);

  const failed = results.find((result) => result.error);
  if (failed?.error) throw failed.error;
  const [
    { data: profiles },
    { data: books },
    { data: likes },
    { data: comments },
    { data: threadReads },
    { data: bookEvents },
  ] = results;

  // 댓글 쓴 사람 중 활동 작성자 프로필에 없는 사람만 더 받는다
  const knownProfileIds = new Set((profiles ?? []).map((p) => p.id));
  const commenterIds = [
    ...new Set(
      (comments ?? [])
        .map((c) => c.user_id)
        .filter((id): id is string => !!id && !knownProfileIds.has(id))
    ),
  ];
  const { data: commenterProfiles, error: commenterError } =
    commenterIds.length > 0
      ? await supabase
          .from('profiles')
          .select('id, nickname, username, photo_url')
          .in('id', commenterIds)
      : { data: [], error: null };
  if (commenterError) throw commenterError;

  return buildActivityItems({
    activities,
    profiles: profiles ?? [],
    books: books ?? [],
    likes: likes ?? [],
    comments: comments ?? [],
    threadReads: threadReads ?? [],
    bookEvents: bookEvents ?? [],
    currentUserId: userId,
    commentProfiles: [
      ...(profiles ?? []).map((p) => ({ ...p, username: p.username ?? null })),
      ...(commenterProfiles ?? []),
    ],
  });
}
