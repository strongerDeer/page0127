'use server';

import { createClient } from '@/shared/config/supabase/server';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { canAccessGrowingLibrary } from './roomAccess';

// 결산을 준비하는 동안 다른 창에서 비공개로 전환하거나 삭제한 기록이
// 있으면 파일을 건네지 않는다. 제목과 표지는 다시 조회할 필요가 없다.
export async function verifyRoomExport(ownerId: string, ids: string[]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.id !== ownerId || isDemoUser(user) || !(await canAccessGrowingLibrary(user))) return false;
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) return false;

  const remaining = new Set(ids);
  const size = 1000;
  for (let offset = 0; remaining.size; offset += size) {
    const { data, error } = await supabase.from('books')
      .select('id')
      .eq('user_id', user.id)
      .eq('is_public', true)
      .order('id')
      .range(offset, offset + size - 1);
    if (error || !data) return false;
    for (const row of data) remaining.delete(row.id);
    if (data.length < size) break;
  }
  return remaining.size === 0;
}
