'use server';

import { revalidatePath, updateTag } from 'next/cache';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import { BOOK_EVENTS_CACHE_TAG } from '@/entities/book-calendar/server';

import { type BookEventFields, toBookEventRow } from '../model/bookEventForm';

/**
 * 책 달력 어드민 저장 — service role 로 쓴다(테이블엔 쓰기 정책이 없다).
 * 저장하면 공개 목록 캐시(1시간)를 태그로 바로 지운다 → 오늘의 문장 한 줄·달력 페이지에 바로 보인다.
 */
function revalidate() {
  updateTag(BOOK_EVENTS_CACHE_TAG);
  revalidatePath('/admin/book-calendar');
}

export async function createBookEvent(fields: BookEventFields): Promise<void> {
  await assertAdmin();
  const row = toBookEventRow(fields);
  const { error } = await createAdminClient().from('book_events').insert(row);
  if (error) throw new Error(`저장 실패: ${error.message}`);
  revalidate();
}

export async function updateBookEvent(
  id: string,
  fields: BookEventFields
): Promise<void> {
  await assertAdmin();
  const row = toBookEventRow(fields);
  const { error } = await createAdminClient()
    .from('book_events')
    .update({ ...row, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(`저장 실패: ${error.message}`);
  revalidate();
}

export async function setBookEventPublished(
  id: string,
  isPublished: boolean
): Promise<void> {
  await assertAdmin();
  const { error } = await createAdminClient()
    .from('book_events')
    .update({ is_published: isPublished, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(`공개 바꾸기 실패: ${error.message}`);
  revalidate();
}

export async function deleteBookEvent(id: string): Promise<void> {
  await assertAdmin();
  const { error } = await createAdminClient()
    .from('book_events')
    .delete()
    .eq('id', id);
  if (error) throw new Error(`삭제 실패: ${error.message}`);
  revalidate();
}
