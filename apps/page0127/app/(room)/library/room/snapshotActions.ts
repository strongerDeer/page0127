'use server';

import { createClient } from '@/shared/config/supabase/server';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { canAccessGrowingLibrary } from '@/features/growing-library/api/roomAccess';
import { storeRoomSnapshot } from '@/features/growing-library/api/storeRoomSnapshot';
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
 * 실패해도 방 이용에는 지장이 없어서 문구 없이 ok 만 돌려준다.
 */
export const saveRoomSnapshotAction = async (form: FormData) => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await canAccessGrowingLibrary(user)) || isDemoUser(user)) {
    return { ok: false } as const;
  }
  const key = form.get('key');
  const thumb = readImage(form.get('thumb'));
  const wide = readImage(form.get('wide'));
  if (!isRoomSnapshotKey(key) || !thumb || !wide) return { ok: false } as const;

  const saved = await storeRoomSnapshot(user.id, key, { thumb, wide });
  return saved ? ({ ok: true } as const) : ({ ok: false } as const);
};
