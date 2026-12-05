import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import {
  BOOK_EVENT_COLUMNS,
  type BookEventRow,
} from '@/entities/book-calendar';

import 'server-only';

/** 어드민 목록 — 공개를 끈 줄까지 전부, 시작일 늦은 순(앞으로 올 행사가 위) */
export async function getAdminBookEvents(): Promise<BookEventRow[]> {
  await assertAdmin();
  const { data, error } = await createAdminClient()
    .from('book_events')
    .select(BOOK_EVENT_COLUMNS)
    .order('starts_on', { ascending: false })
    .limit(1000);
  if (error) throw new Error(`책 달력 목록 조회 실패: ${error.message}`);
  return (data as BookEventRow[] | null) ?? [];
}
