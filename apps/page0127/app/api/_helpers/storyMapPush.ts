import { createAdminClient } from '@/shared/config/supabase/admin';

import { isPushConfigured, sendPushForNotifications } from './push';

import type { PushableNotification } from '@/entities/notification';

import 'server-only';

// 알림함은 공개 트랜잭션에서 이미 채웠다. 푸시는 구독이 있는 기기에만 보낸다.
export async function sendPendingMapPushes(bookId: string | null = null) {
  if (!isPushConfigured()) return;
  try {
    const client = createAdminClient();
    for (;;) {
      const { data, error } = await client.rpc('claim_story_map_pushes', {
        p_book_id: bookId,
      });
      if (error) throw error;
      if (!data?.length) return;
      await sendPushForNotifications(data as PushableNotification[]);
      if (data.length < 100) return;
    }
  } catch (error) {
    console.error('[blog] 인물관계도 완성 푸시 발송 실패', error);
  }
}
