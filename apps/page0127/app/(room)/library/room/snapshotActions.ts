'use server';

import { refresh } from 'next/cache';

import { createClient } from '@/shared/config/supabase/server';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { getPublishedRoomAppearance } from '@/features/growing-library/api/getPublishedRoomAppearance';
import { getRoomSnapshot } from '@/features/growing-library/api/getRoomSnapshot';
import { canAccessGrowingLibrary } from '@/features/growing-library/api/roomAccess';
import { storeRoomSnapshot } from '@/features/growing-library/api/storeRoomSnapshot';
import { verifyRoomExport } from '@/features/growing-library/api/verifyRoomExport';
import { isRoomSnapshotKey } from '@/features/growing-library/model/roomSnapshot';

const IMAGE_TYPES = new Set(['image/webp', 'image/jpeg']);
/** 폰 그림 ~60KB, PC 배너 ~150KB(webp). 사파리 jpeg 도 넉넉히 들어가게 2MB */
const MAX_BYTES = 2_000_000;

const readImage = (value: FormDataEntryValue | null) =>
  value instanceof File && IMAGE_TYPES.has(value.type) && value.size > 0 && value.size <= MAX_BYTES
    ? value
    : null;

/**
 * 주인이 방에 들어왔을 때 브라우저가 찍은 방 사진(비공개 책 가림)을 받는다.
 * 오래된 창은 재시도로 덮어쓰지 않고 최신 방을 다시 불러오도록 구분한다.
 */
export const saveRoomSnapshotAction = async (form: FormData) => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await canAccessGrowingLibrary(user)) || isDemoUser(user)) {
    return { ok: false } as const;
  }
  if (form.get('ownerId') !== user.id) return { ok: false } as const;
  const key = form.get('key');
  const thumb = readImage(form.get('thumb'));
  const wide = readImage(form.get('wide'));
  if (!isRoomSnapshotKey(key) || !thumb || !wide) return { ok: false } as const;

  // 촬영 중 다른 탭에서 계정·공개 범위·꾸미기가 바뀌면 이전 장면을 게시하지 않는다.
  const raw = form.get('ids');
  if (typeof raw !== 'string') return { ok: false } as const;
  let ids: unknown;
  try {
    ids = JSON.parse(raw);
  } catch {
    return { ok: false } as const;
  }
  if (!Array.isArray(ids) || !(await verifyRoomExport(user.id, ids))) return { ok: false } as const;
  const [current, appearance] = await Promise.all([
    getRoomSnapshot(user.id),
    getPublishedRoomAppearance(user.id, supabase),
  ]);
  if (appearance.avatar === undefined) return { ok: false } as const;
  if (
    appearance.style !== form.get('style') ||
    (appearance.avatar ?? '') !== form.get('avatar')
  ) return { ok: false, stale: true } as const;
  if (current.key === key && current.urls) {
    refresh();
    return { ok: true } as const;
  }
  if ((current.key ?? '') !== form.get('previous')) return { ok: false, stale: true } as const;
  const saved = await storeRoomSnapshot(user.id, key, { thumb, wide });
  if (saved) refresh();
  return saved ? ({ ok: true } as const) : ({ ok: false } as const);
};
