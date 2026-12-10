import { createAdminClient } from '@/shared/config/supabase/admin';

/** 답글 알림의 수신자는 책 소유자와 다를 수 있어 관리자 권한으로 정리한다. */
export async function removeDeletedBookNotifications(ids: string[]) {
  try {
    const { error } = await createAdminClient()
      .from('notifications')
      .delete()
      .eq('target_type', 'book')
      .in('target_id', ids);

    if (error) {
      console.error('삭제한 책의 알림 정리 실패:', error.message);
    }
  } catch (error) {
    // 책 삭제는 이미 끝났다. 알림 정리에 실패해도 삭제 요청은 성공이다.
    console.error('삭제한 책의 알림 정리 실패:', error);
  }
}
