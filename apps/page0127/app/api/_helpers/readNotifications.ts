import { createClient } from '@/shared/config/supabase/server';

import { loadNotificationTargets } from './notificationTargets';

import type {
  GetNotificationsOptions,
  NotificationWithActor,
} from '@/entities/notification';

// 서버 첫 페이지와 필터·추가 조회에 같은 RLS 및 사용자 조건을 적용한다.
export async function readNotifications({
  userId,
  limit = 20,
  offset = 0,
  is_read,
  envelopeId,
}: GetNotificationsOptions & { envelopeId?: string }): Promise<
  NotificationWithActor[]
> {
  const supabase = await createClient();
  // 알림 조회 쿼리 구성
  let query = supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + limit - 1);

  if (envelopeId) query = query.eq('id', envelopeId);
  if (is_read !== undefined) query = query.eq('is_read', is_read);

  const { data: notifications, error } = await query;

  if (error) {
    throw error;
  }

  // 알림이 없으면 빈 배열 반환
  if (!notifications || notifications.length === 0) {
    return [];
  }

  const envelopeIds = notifications
    .filter((n) => n.type === 'reading_nudge')
    .map((n) => n.id);
  // actor 프로필 정보 조회 (별도로)
  const actorIds = [...new Set(notifications.map((n) => n.actor_id))];
  // 알림이 가리키는 책 제목·답글 여부 — 프로필과 함께 읽는다
  const [
    { data: profiles, error: profileError },
    targetOf,
    { data: envelopes, error: envelopeError },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, nickname, photo_url, username')
      .in('id', actorIds),
    loadNotificationTargets(supabase, notifications),
    envelopeIds.length
      ? supabase
          .from('reading_envelopes')
          .select('notification_id, kind, saved_book_id, saved_at, accepted_at')
          .in('notification_id', envelopeIds)
          .eq('user_id', userId)
      : { data: [], error: null },
  ]);

  if (profileError) {
    console.error('프로필 조회 에러:', profileError);
  }

  if (envelopeError) throw envelopeError;
  const envelopeMap = new Map(
    (envelopes ?? []).map((e) => [e.notification_id, e])
  );
  // 프로필 정보 매핑
  const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);

  const notificationsWithActor = notifications.map((notification) => ({
    ...notification,
    target: targetOf(notification),
    envelope: envelopeMap.get(notification.id) ?? null,
    actor: profileMap.get(notification.actor_id) || {
      id: notification.actor_id,
      nickname: '알 수 없음',
      photo_url: null,
      username: null,
    },
  }));

  return notificationsWithActor;
}
