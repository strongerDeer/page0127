'use server';

import { revalidatePath, updateTag } from 'next/cache';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import { COVER_THEMES_CACHE_TAG } from '@/entities/banner/api/getActiveCoverTheme';
import {
  DEFAULT_COVER_BG,
  DEFAULT_COVER_FG,
} from '@/entities/banner/lib/mapSlides';
import {
  COVER_THEME_COLUMNS,
  type CoverThemeRow,
} from '@/entities/banner/types';

import { kstInputToIso } from '../lib/kstTime';
import { diffSlide, type SlideEventAction } from '../lib/slideEvents';
import { artUrlOrNull, clamp, colorOrNull, emptyToNull } from './formValues';

/**
 * 표지 테마 편집 폼 값(cover_themes 한 줄) — 2026-12-01 HJ "배너랑 표지 분리".
 * 띠지 배너(slideActions)와 같은 방식: 폼은 문자열, 저장할 때 DB 규칙에 맞춘다.
 */
export type CoverFields = {
  /** 어드민에서 부르는 이름(예: 2026 크리스마스) — 화면엔 안 나온다 */
  name: string;
  bg: string;
  fg: string;
  /** 비우면 기본 제목 */
  title: string;
  /** 큰 숫자. 비우면 0127 */
  big_number: string;
  show_number: boolean;
  /** banner-art 버킷 공개 URL. 비우면 그림 없음 */
  art_url: string;
  art_x: number;
  art_y: number;
  /** 표지 너비 대비 %(10~100) */
  art_w: number;
  /** 예약 게시 — datetime-local 문자열(**한국 시간**), 비우면 제한 없음 */
  starts_at: string;
  ends_at: string;
};

/** 큰 숫자는 6자까지(DB CHECK 과 같다) — "1225", "2027" 같은 날짜·해 */
const BIG_NUMBER_MAX = 6;

const toRow = (fields: CoverFields) => ({
  name: fields.name.trim(),
  bg: colorOrNull(fields.bg) ?? DEFAULT_COVER_BG,
  fg: colorOrNull(fields.fg) ?? DEFAULT_COVER_FG,
  title: emptyToNull(fields.title),
  big_number: emptyToNull(fields.big_number)?.slice(0, BIG_NUMBER_MAX) ?? null,
  show_number: Boolean(fields.show_number),
  art_url: artUrlOrNull(fields.art_url),
  art_x: clamp(fields.art_x, 0, 100),
  art_y: clamp(fields.art_y, 0, 100),
  art_w: clamp(fields.art_w, 10, 100),
  starts_at: kstInputToIso(fields.starts_at),
  ends_at: kstInputToIso(fields.ends_at),
});

type AdminClient = ReturnType<typeof createAdminClient>;

function revalidate() {
  // 홈 표지는 5분 캐시다 — 저장하면 바로 보이도록 지운다
  updateTag(COVER_THEMES_CACHE_TAG);
  revalidatePath('/admin/banners');
  revalidatePath('/');
}

/** 기록에 보이는 이름 — 띠지 배너 기록과 한 목록에 섞이므로 앞에 [표지] */
const coverTitle = (row: Pick<CoverThemeRow, 'name'> | null) =>
  `[표지] ${row?.name.trim() || '이름 없음'}`;

/**
 * 수정 기록 — 띠지 배너와 같은 표(hero_slide_events)에 slide_id 없이 남긴다.
 * 표지만의 기록 표를 따로 두지 않은 이유: 한 사람이 가끔 바꾸는 값이라 "언제 무엇을"만 보이면 충분하다.
 * 기록이 실패해도 저장은 끝났으므로 던지지 않는다(slideActions.logEvent 와 같다).
 */
async function logCoverEvent(
  supabase: AdminClient,
  event: {
    title: string;
    action: SlideEventAction;
    actorId: string;
    changes?: Record<string, { from: unknown; to: unknown }>;
  }
): Promise<void> {
  const { error } = await supabase.from('hero_slide_events').insert({
    slide_id: null,
    slide_title: event.title,
    action: event.action,
    changes: event.changes ?? {},
    actor_id: event.actorId,
  });
  if (error) console.error('[cover] 수정 기록 저장 실패:', error.message);
}

async function readCover(
  supabase: AdminClient,
  id: string
): Promise<CoverThemeRow | null> {
  const { data } = await supabase
    .from('cover_themes')
    .select(COVER_THEME_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  return (data as CoverThemeRow | null) ?? null;
}

/** 표지 기록은 띠지와 칸 이름이 겹친다(bg·fg) — 기록 화면이 "표지 색"으로 읽게 이름을 바꿔 둔다 */
const renameCoverKeys = (changes: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(changes).map(([k, v]) => [
      k === 'bg' ? 'cover_bg' : k === 'fg' ? 'cover_fg' : k,
      v,
    ])
  ) as Record<string, { from: unknown; to: unknown }>;

export async function createCover(): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();
  const { error } = await supabase.from('cover_themes').insert({
    name: '새 표지',
    // 꺼 둔 채 만든다 — 다 꾸민 뒤 저장하고 켠다
    is_active: false,
  });
  if (error) throw new Error(`표지 생성 실패: ${error.message}`);
  await logCoverEvent(supabase, {
    title: coverTitle({ name: '새 표지' }),
    action: 'create',
    actorId: admin.id,
  });
  revalidate();
}

export async function updateCover(
  id: string,
  fields: CoverFields
): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();
  const before = await readCover(supabase, id);
  const row = toRow(fields);
  const { error } = await supabase
    .from('cover_themes')
    .update({ ...row, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) {
    if (error.message.includes('cover_themes_period_order'))
      throw new Error('종료 시각이 시작 시각보다 앞설 수 없습니다.');
    if (error.message.includes('big_number'))
      throw new Error(`큰 숫자는 ${BIG_NUMBER_MAX}자까지 쓸 수 있어요.`);
    throw new Error(`표지 저장 실패: ${error.message}`);
  }
  const changes = before ? diffSlide(before, row) : {};
  if (!before || Object.keys(changes).length > 0) {
    await logCoverEvent(supabase, {
      title: coverTitle(row),
      action: 'update',
      actorId: admin.id,
      changes: renameCoverKeys(changes),
    });
  }
  revalidate();
}

export async function toggleCoverActive(
  id: string,
  active: boolean
): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();
  const { error } = await supabase
    .from('cover_themes')
    .update({ is_active: active, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(`상태 변경 실패: ${error.message}`);
  await logCoverEvent(supabase, {
    title: coverTitle(await readCover(supabase, id)),
    action: active ? 'activate' : 'deactivate',
    actorId: admin.id,
  });
  revalidate();
}

/** 작년 크리스마스 표지를 날짜만 바꿔 다시 쓰기 — 복제본은 꺼진 채 생긴다 */
export async function duplicateCover(id: string): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();
  const source = await readCover(supabase, id);
  if (!source) throw new Error('복제할 표지를 읽지 못했습니다.');
  const { id: _id, created_at: _c, updated_at: _u, ...copy } = source;
  const { error } = await supabase
    .from('cover_themes')
    .insert({ ...copy, name: `${source.name} 복사본`, is_active: false });
  if (error) throw new Error(`표지 복제 실패: ${error.message}`);
  await logCoverEvent(supabase, {
    title: coverTitle(source),
    action: 'duplicate',
    actorId: admin.id,
  });
  revalidate();
}

export async function deleteCover(id: string): Promise<void> {
  const admin = await assertAdmin();
  const supabase = createAdminClient();
  const before = await readCover(supabase, id);
  const { error } = await supabase.from('cover_themes').delete().eq('id', id);
  if (error) throw new Error(`표지 삭제 실패: ${error.message}`);
  await logCoverEvent(supabase, {
    title: coverTitle(before),
    action: 'delete',
    actorId: admin.id,
  });
  revalidate();
}
