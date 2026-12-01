import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import {
  COVER_THEME_COLUMNS,
  type CoverThemeRow,
} from '@/entities/banner/types';

/** 어드민 표지 목록 — 꺼진·지난 것까지 전부. 시작이 늦은 순(홈이 고르는 순서와 같다) */
export async function getAllCovers(): Promise<CoverThemeRow[]> {
  await assertAdmin();
  const { data, error } = await createAdminClient()
    .from('cover_themes')
    .select(COVER_THEME_COLUMNS)
    .order('starts_at', { ascending: false, nullsFirst: false })
    .order('updated_at', { ascending: false });

  if (error) console.error('[admin] 표지 목록 조회 실패:', error.message);
  return (data as CoverThemeRow[] | null) ?? [];
}
