'use server';

import { revalidatePath } from 'next/cache';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import { revalidateBookInfoPages } from '@/shared/lib/cache/revalidateBookInfoPages';
import { isValidIsbn13 } from '@/shared/lib/isbn';

import { ensureProviderCatalog } from '@/entities/book/api/ensureProviderCatalog';

import { parseEditorNote } from '../model/editorNote';

/**
 * 어드민 "전체 도서" (Server Actions) — HJ 2026-12-04.
 *
 * 결과는 throw 대신 { ok, message } 로 돌려 화면이 토스트로 알린다(오늘의 문장 관리와 같은 규칙).
 * 권한 없음(assertAdmin)만 그대로 throw. 쓰기는 service role — 에디터 노트 열은
 * DB 트리거(guard_global_book_editor_note)가 service role 이 아니면 되돌린다.
 */
const uuid = /^[0-9a-f-]{36}$/i;

const revalidate = () => {
  revalidatePath('/admin/catalog');
  // 책 정보 페이지(ISR)·전체 도서 목록을 바로 버린다 — 1시간 기다리지 않게
  revalidateBookInfoPages();
};

export type AddCatalogBookResult =
  | { ok: true; id: string; title: string; existed: boolean }
  | { ok: false; message: string };

/**
 * 서점(YES24)에서 고른 책을 전체 도서에 넣는다. 사용자가 책을 담을 때와 같은 길
 * (ensureProviderCatalog: 서점 원본 서지 확인·승인 상태)이고, 서재 책이 없어 책등을 따로
 * 채울 길이 없으니 withSpine 으로 책등도 함께 확인한다. 이미 있으면 그 책을 알려 준다.
 */
export async function addCatalogBookAction(
  isbn: string
): Promise<AddCatalogBookResult> {
  await assertAdmin();
  const value = isbn.trim();
  if (!isValidIsbn13(value)) {
    return { ok: false, message: 'ISBN-13 이 있는 책만 넣을 수 있어요.' };
  }

  const client = createAdminClient();
  const find = () =>
    client
      .from('global_books')
      .select('id, title')
      .eq('isbn', value)
      .maybeSingle();

  const before = await find();
  if (before.data) {
    return {
      ok: true,
      id: before.data.id,
      title: before.data.title,
      existed: true,
    };
  }

  try {
    await ensureProviderCatalog(value, { withSpine: true });
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : '전체 도서에 넣지 못했어요.',
    };
  }

  const after = await find();
  if (!after.data) {
    return { ok: false, message: '넣은 책을 다시 찾지 못했어요.' };
  }
  revalidate();
  return {
    ok: true,
    id: after.data.id,
    title: after.data.title,
    existed: false,
  };
}

export type EditorNoteResult = { ok: true } | { ok: false; message: string };

/** 에디터 노트 저장·지우기(빈 칸이면 지운다) */
export async function saveEditorNoteAction(
  id: string,
  note: string
): Promise<EditorNoteResult> {
  await assertAdmin();
  if (!uuid.test(id)) return { ok: false, message: '책을 찾지 못했어요.' };
  const parsed = parseEditorNote(note);
  if (!parsed.ok) return parsed;

  const { error } = await createAdminClient()
    .from('global_books')
    .update({
      editor_note: parsed.value,
      editor_note_updated_at: parsed.value ? new Date().toISOString() : null,
    })
    .eq('id', id);
  if (error) {
    return {
      ok: false,
      message:
        '저장하지 못했어요. DB 마이그레이션(에디터 노트 열)이 적용됐는지 확인해 주세요.',
    };
  }
  revalidate();
  return { ok: true };
}
