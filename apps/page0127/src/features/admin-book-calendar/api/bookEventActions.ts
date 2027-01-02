'use server';

import { revalidatePath, updateTag } from 'next/cache';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import {
  PUBLIC_CALENDAR_RENDER_PAGE,
  PUBLIC_HOME_RENDER_PAGE,
} from '@/shared/lib/cache/publicRenderPaths';

import { BOOK_EVENTS_CACHE_TAG } from '@/entities/book-calendar/server';

import { type BookEventFields, toBookEventRow } from '../model/bookEventForm';

/**
 * 책 달력 어드민 저장 — service role 로 쓴다(테이블엔 쓰기 정책이 없다).
 * 저장하면 공개 목록 캐시(1시간)를 태그로 바로 지운다 → 오늘의 문장 한 줄·달력 페이지에 바로 보인다.
 */
/**
 * 서버 액션 결과 — 던지지 않고 돌려준다.
 * 왜: 운영 빌드는 서버 액션에서 던진 Error 문구를 가린다("Minified React error #441").
 * "끝 날짜가 시작보다 빨라요" 같은 고칠 곳 안내가 사라지지 않게 문구를 값으로 넘긴다.
 */
export type BookEventActionResult =
  { ok: true; url?: string } | { ok: false; error: string };

async function guard(
  fn: () => Promise<string | void>
): Promise<BookEventActionResult> {
  try {
    const url = await fn();
    return url ? { ok: true, url } : { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : '처리 중 오류가 발생했어요',
    };
  }
}

const POSTER_BUCKET = 'book-event-posters';
/** 브라우저가 800px WEBP 로 줄여 보내므로 보통 수백 KB — 버킷 한도와 같다 */
const MAX_POSTER_BYTES = 1024 * 1024;
const POSTER_EXTENSION: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
};

/** 포스터는 우리 버킷에 올린 것만(외부 주소는 CSP 가 막고 깨지기도 한다 — 배너 그림과 같은 규칙) */
function assertOwnPoster(url: string | null) {
  if (!url) return;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (
    !base ||
    !url.startsWith(`${base}/storage/v1/object/public/${POSTER_BUCKET}/`)
  )
    throw new Error('포스터는 이 화면에서 올린 파일만 쓸 수 있어요');
}

function revalidate() {
  updateTag(BOOK_EVENTS_CACHE_TAG);
  revalidatePath(PUBLIC_CALENDAR_RENDER_PAGE, 'page');
  revalidatePath(PUBLIC_HOME_RENDER_PAGE, 'page');
  revalidatePath('/admin/book-calendar');
}

export async function createBookEvent(
  fields: BookEventFields
): Promise<BookEventActionResult> {
  return guard(async () => {
    await assertAdmin();
    const row = toBookEventRow(fields);
    assertOwnPoster(row.poster_url);
    const { error } = await createAdminClient().from('book_events').insert(row);
    if (error) throw new Error(`저장 실패: ${error.message}`);
    revalidate();
  });
}

export async function updateBookEvent(
  id: string,
  fields: BookEventFields
): Promise<BookEventActionResult> {
  return guard(async () => {
    await assertAdmin();
    const row = toBookEventRow(fields);
    assertOwnPoster(row.poster_url);
    const { error } = await createAdminClient()
      .from('book_events')
      .update({ ...row, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw new Error(`저장 실패: ${error.message}`);
    revalidate();
  });
}

export async function setBookEventPublished(
  id: string,
  isPublished: boolean
): Promise<BookEventActionResult> {
  return guard(async () => {
    await assertAdmin();
    const { error } = await createAdminClient()
      .from('book_events')
      .update({
        is_published: isPublished,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw new Error(`공개 바꾸기 실패: ${error.message}`);
    revalidate();
  });
}

export async function deleteBookEvent(
  id: string
): Promise<BookEventActionResult> {
  return guard(async () => {
    await assertAdmin();
    const { error } = await createAdminClient()
      .from('book_events')
      .delete()
      .eq('id', id);
    if (error) throw new Error(`삭제 실패: ${error.message}`);
    revalidate();
  });
}

/**
 * 포스터를 올리고 공개 주소를 돌려준다(result.url) — 저장은 따로(폼의 저장 버튼).
 * 버킷에 쓰기 정책이 없어 service role 로만 올린다 → "누가 올리나"가 assertAdmin 한 곳에서 정해진다.
 */
export async function uploadBookEventPoster(
  formData: FormData
): Promise<BookEventActionResult> {
  return guard(async () => {
    await assertAdmin();
    const file = formData.get('file');
    if (!(file instanceof File)) throw new Error('파일이 없어요');
    const ext = POSTER_EXTENSION[file.type];
    if (!ext) throw new Error('PNG·WEBP·JPG 그림만 올릴 수 있어요');
    if (file.size > MAX_POSTER_BYTES)
      throw new Error('그림이 너무 커요. 1MB 이하로 올려 주세요');

    const supabase = createAdminClient();
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from(POSTER_BUCKET)
      .upload(path, file, {
        contentType: file.type,
        // 파일 이름이 매번 새로라 내용이 바뀌지 않는다 — 오래 캐시해도 된다
        cacheControl: '31536000',
        upsert: false,
      });
    if (error) throw new Error(`포스터 업로드 실패: ${error.message}`);
    return supabase.storage.from(POSTER_BUCKET).getPublicUrl(path).data
      .publicUrl;
  });
}
