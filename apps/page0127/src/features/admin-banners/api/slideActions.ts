'use server';

import { revalidatePath, updateTag } from 'next/cache';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import { HERO_SLIDES_CACHE_TAG } from '@/entities/banner/api/getActiveHeroSlides';
import { HERO_SLIDE_COLUMNS, type HeroSlideRow } from '@/entities/banner/types';

import { kstInputToIso } from '../lib/kstTime';
import { diffSlide, type SlideEventAction } from '../lib/slideEvents';
import { slideTitle } from '../lib/slideStatus';
import {
  ART_EXTENSION_BY_TYPE,
  artUrlOrNull,
  BANNER_ART_BUCKET,
  MAX_BANNER_ART_BYTES,
} from './formValues';

export type SlideFields = {
  eyebrow: string;
  line1: string;
  line2: string;
  sub: string;
  href: string;
  cta: string;
  bg: string;
  fg: string;
  /** 노출 대상 — all/guest/member */
  audience: 'all' | 'guest' | 'member';
  /** 예약 게시. 폼에서는 datetime-local 문자열(**한국 시간**)이고, 비어 있으면 '제한 없음' */
  starts_at: string;
  ends_at: string;
  /** 띠지 배경 그림 — banner-art 버킷 공개 URL. 비우면 그림 없음 */
  belt_art_url: string;
};

/** 폼 값 → DB 행. 예약 시각은 KST 로 붙이고, 종류·범위를 DB CHECK 에 맞춘다 */
const toRow = (fields: SlideFields) => ({
  eyebrow: fields.eyebrow,
  line1: fields.line1,
  line2: fields.line2,
  sub: fields.sub,
  href: fields.href,
  cta: fields.cta,
  bg: fields.bg,
  fg: fields.fg,
  audience: fields.audience,
  starts_at: kstInputToIso(fields.starts_at),
  ends_at: kstInputToIso(fields.ends_at),
  // 띠지 배너 테이블엔 이제 띠지만 — 저장하면 늘 '직접 띠지'다(표지는 cover_themes, 2026-12-01).
  // 옛 '기본 띠지 + 표지만' 줄도 고쳐 저장하면 띠지 롤링에 들어온다
  belt_style: 'custom' as const,
  belt_art_url: artUrlOrNull(fields.belt_art_url),
});

/** 맨 끝 순서 번호. 읽기 실패 시 0 으로 떨어져 기존 슬라이드와 겹칠 수 있으므로 던진다 */
async function nextSortOrder(
  supabase: ReturnType<typeof createAdminClient>
): Promise<number> {
  const { data: last, error } = await supabase
    .from('hero_slides')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`슬라이드 순서 조회 실패: ${error.message}`);
  return (last?.sort_order ?? -1) + 1;
}

function revalidate() {
  // 홈의 슬라이드는 5분 캐시다 — 저장하면 바로 보이도록 캐시를 지운다
  updateTag(HERO_SLIDES_CACHE_TAG);
  revalidatePath('/admin/banners');
  revalidatePath('/');
}

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * 수정 기록 한 줄 남기기(hero_slide_events, 2026-11-27 HJ ②안).
 *
 * 기록이 실패해도 저장 자체는 이미 끝났으므로 던지지 않는다 — 기록 때문에 배너 저장이
 * 막히면 주객이 바뀐다. 대신 서버 로그(Sentry)로 남겨 빠진 기록을 알 수 있게 한다.
 */
async function logEvent(
  supabase: AdminClient,
  event: {
    slideId: string | null;
    title: string;
    action: SlideEventAction;
    actorId: string;
    changes?: Record<string, { from: unknown; to: unknown }>;
  }
): Promise<void> {
  const { error } = await supabase.from('hero_slide_events').insert({
    slide_id: event.slideId,
    slide_title: event.title,
    action: event.action,
    changes: event.changes ?? {},
    actor_id: event.actorId,
  });
  if (error) console.error('[banner] 수정 기록 저장 실패:', error.message);
}

/** 기록에 이름을 남기려고 지우기·켜기 전 행을 읽는다. 못 읽으면 이름 없이 남긴다 */
async function readSlide(
  supabase: AdminClient,
  id: string
): Promise<HeroSlideRow | null> {
  const { data } = await supabase
    .from('hero_slides')
    .select(HERO_SLIDE_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  return (data as HeroSlideRow | null) ?? null;
}

export async function createSlide(): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();

  // 새 슬라이드는 맨 끝 순서로
  const nextOrder = await nextSortOrder(supabase);

  const { data: created, error } = await supabase
    .from('hero_slides')
    .insert({
      eyebrow: '',
      line1: '새 배너',
      line2: '문구를 입력하세요',
      sub: '',
      href: '/login',
      cta: '자세히',
      // 띠지 기본색(크림 종이·남색 글자) — AboutHero 의 --belt 와 같다
      bg: '#f6efe2',
      fg: '#14294e',
      sort_order: nextOrder,
      is_active: false, // 기본은 꺼둔 채 생성(편집 후 켜기)
    })
    .select('id')
    .single();
  if (error) throw new Error(`슬라이드 생성 실패: ${error.message}`);
  await logEvent(supabase, {
    slideId: created.id,
    title: '새 배너 문구를 입력하세요',
    action: 'create',
    actorId: admin.id,
  });
  revalidate();
}

export async function updateSlide(
  id: string,
  fields: SlideFields
): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();
  // 바뀐 칸만 기록하려고 저장 전 값을 읽어 둔다
  const before = await readSlide(supabase, id);
  const row = toRow(fields);
  const { error } = await supabase
    .from('hero_slides')
    .update({ ...row, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) {
    // 기간이 거꾸로면 DB CHECK 이 막는다 — 그 뜻을 운영자 말로 옮긴다
    if (error.message.includes('hero_slides_period_order')) {
      throw new Error('종료 시각이 시작 시각보다 앞설 수 없습니다.');
    }
    throw new Error(`슬라이드 저장 실패: ${error.message}`);
  }
  const changes = before ? diffSlide(before, row) : {};
  // 아무것도 안 바꾸고 저장만 누른 건 기록하지 않는다
  if (!before || Object.keys(changes).length > 0) {
    await logEvent(supabase, {
      slideId: id,
      title: slideTitle(row),
      action: 'update',
      actorId: admin.id,
      changes,
    });
  }
  revalidate();
}

/**
 * 슬라이드를 그대로 복제한다 — 작년 크리스마스 표지를 올해 날짜만 바꿔 다시 쓰는 용도.
 * 복제본은 **꺼진 채** 맨 끝에 생긴다(같은 기간에 둘이 동시에 뜨지 않게). 클릭 수는 0부터.
 */
export async function duplicateSlide(id: string): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();
  const { data: source, error: readErr } = await supabase
    .from('hero_slides')
    .select('*')
    .eq('id', id)
    .single();
  if (readErr || !source)
    throw new Error(`복제할 슬라이드를 읽지 못했습니다: ${readErr?.message}`);

  // 행 고유값(아이디·시각·클릭 수)은 새로 시작한다
  const copy: Record<string, unknown> = { ...source };
  for (const key of ['id', 'created_at', 'updated_at', 'click_count'])
    delete copy[key];
  const { data: created, error } = await supabase
    .from('hero_slides')
    .insert({
      ...copy,
      sort_order: await nextSortOrder(supabase),
      is_active: false,
    })
    .select('id')
    .single();
  if (error) throw new Error(`슬라이드 복제 실패: ${error.message}`);
  await logEvent(supabase, {
    slideId: created.id,
    title: slideTitle(source as HeroSlideRow),
    action: 'duplicate',
    actorId: admin.id,
  });
  revalidate();
}

/**
 * 표지 그림을 올리고 공개 주소를 돌려준다.
 *
 * 왜 서버 액션인가(HJ 11/17 A안): 버킷에 쓰기 정책을 두지 않고 service role 로만 올린다.
 * 그러면 "누가 올릴 수 있나"가 assertAdmin 한 곳에서 정해진다. 파일은 브라우저가
 * 600px WEBP 로 줄여서 보내므로 요청이 작다.
 */
export async function uploadBannerArt(formData: FormData): Promise<string> {
  await assertAdmin();
  const file = formData.get('file');
  if (!(file instanceof File)) throw new Error('파일이 없습니다.');
  const ext = ART_EXTENSION_BY_TYPE[file.type];
  if (!ext) throw new Error('PNG·WEBP·JPG 그림만 올릴 수 있습니다.');
  if (file.size > MAX_BANNER_ART_BYTES)
    throw new Error('그림이 너무 큽니다. 1MB 이하로 올려 주세요.');

  const supabase = createAdminClient();
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(BANNER_ART_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      // 파일 이름이 매번 새로라 내용이 바뀌지 않는다 — 오래 캐시해도 된다
      cacheControl: '31536000',
      upsert: false,
    });
  if (error) throw new Error(`그림 업로드 실패: ${error.message}`);
  return supabase.storage.from(BANNER_ART_BUCKET).getPublicUrl(path).data
    .publicUrl;
}

export async function deleteSlide(id: string): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();
  // 지운 뒤에도 무엇을 지웠는지 보이게 이름을 먼저 읽는다(기록의 slide_id 는 SET NULL 이 된다)
  const before = await readSlide(supabase, id);
  const { error } = await supabase.from('hero_slides').delete().eq('id', id);
  if (error) throw new Error(`슬라이드 삭제 실패: ${error.message}`);
  await logEvent(supabase, {
    slideId: null,
    title: before ? slideTitle(before) : '',
    action: 'delete',
    actorId: admin.id,
  });
  revalidate();
}

export async function toggleActive(id: string, active: boolean): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();
  const { error } = await supabase
    .from('hero_slides')
    .update({ is_active: active, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(`상태 변경 실패: ${error.message}`);
  const slide = await readSlide(supabase, id);
  await logEvent(supabase, {
    slideId: id,
    title: slide ? slideTitle(slide) : '',
    action: active ? 'activate' : 'deactivate',
    actorId: admin.id,
  });
  revalidate();
}

// 배열 인덱스를 각 행의 sort_order로 저장한다.
export async function reorderSlides(orderedIds: string[]): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();
  for (let i = 0; i < orderedIds.length; i++) {
    const { error } = await supabase
      .from('hero_slides')
      .update({ sort_order: i, updated_at: new Date().toISOString() })
      .eq('id', orderedIds[i]);
    if (error) throw new Error(`순서 저장 실패: ${error.message}`);
  }
  // 순서는 "홈에 무엇이 나오나"를 바꾸므로 맨 위가 된 배너를 이름으로 남긴다
  const top = orderedIds[0] ? await readSlide(supabase, orderedIds[0]) : null;
  await logEvent(supabase, {
    slideId: top?.id ?? null,
    title: top ? slideTitle(top) : '',
    action: 'reorder',
    actorId: admin.id,
  });
  revalidate();
}
