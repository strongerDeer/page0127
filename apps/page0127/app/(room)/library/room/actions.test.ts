import { beforeEach, describe, expect, it, vi } from 'vitest';

import { parseRoomAppearance } from '@/features/growing-library/model/roomAppearance';
import { readRoomAvatarLook } from '@/features/growing-library/model/roomAvatarLook';

import { saveRoomSettingsAction } from './actions';

import type { RoomSettingsChanges } from '@/features/growing-library/model/roomAppearance';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  books: vi.fn(),
  write: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.refresh }));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/features/growing-library/api/writeRoomAppearance', () => ({
  writeRoomAppearance: mocks.write,
}));
vi.mock('@/widgets/public-library/api/getLibraryBooks', () => ({
  getLibraryBooks: mocks.books,
}));

const changes = {
  style: 'brown',
  avatar: { gender: 'man', look: readRoomAvatarLook() },
  decor: { choices: {}, shelf: null, hiddenRewards: ['rug'] },
} satisfies RoomSettingsChanges;
const save = () => saveRoomSettingsAction(changes);

describe('서재 꾸미기 일괄 적용', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('ADMIN_EMAILS', 'admin@example.test');
    mocks.getUser.mockResolvedValue({
      data: { user: { id: 'owner', email: 'admin@example.test' } },
    });
    mocks.books.mockResolvedValue([]);
    mocks.write.mockResolvedValue(true);
  });

  it('세 탭의 변경을 한 번에 저장한다', async () => {
    expect(await save()).toEqual({ ok: true });
    expect(mocks.write).toHaveBeenCalledExactlyOnceWith('owner', {
      style: 'brown',
      avatar: 'man',
      avatar_look: changes.avatar.look,
      decor: changes.decor,
    });
    expect(mocks.refresh).toHaveBeenCalledExactlyOnceWith('/library/room');
  });

  it('선택한 외형은 다른 설정을 덮지 않고 방문자와 재방문자가 그대로 읽는다', async () => {
    const look = {
      hair: { woman: 'high-bun', man: 'regent' },
      hairColor: { woman: 'chestnut', man: 'bleach-blonde' },
      outfit: 'hoodie', outfitColor: 'burgundy', headphones: true,
    } as const;
    expect(await saveRoomSettingsAction({ avatar: { gender: 'woman', look } })).toEqual({ ok: true });
    expect(mocks.write).toHaveBeenCalledExactlyOnceWith('owner', { avatar: 'woman', avatar_look: look });
    expect(parseRoomAppearance(mocks.write.mock.calls[0][1]).avatarLook).toEqual(look);
  });

  it('스타일만 변경하면 다른 설정과 책 목록을 건드리지 않는다', async () => {
    await saveRoomSettingsAction({ style: 'blue' });
    expect(mocks.books).not.toHaveBeenCalled();
    expect(mocks.write).toHaveBeenCalledExactlyOnceWith('owner', { style: 'blue' });
  });

  it('조회 오류나 잠긴 소품이 있으면 다른 변경도 저장하지 않는다', async () => {
    mocks.books.mockResolvedValueOnce(null);
    expect((await save()).ok).toBe(false);
    const locked = await saveRoomSettingsAction({
      style: 'brown',
      decor: { choices: { rug: 'rug' }, shelf: null },
    });
    expect(locked.ok).toBe(false);
    expect(mocks.write).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('저장 실패 후 동일한 변경으로 다시 적용할 수 있다', async () => {
    mocks.write.mockResolvedValueOnce(false);
    expect((await save()).ok).toBe(false);
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect((await save()).ok).toBe(true);
  });

  it('비로그인, 익명 세션과 체험 계정은 저장할 수 없다', async () => {
    // 관리자가 아닌 일반 회원도 내 방을 꾸민다(2026-12-24 전체 오픈) — 막는 건 아래 셋뿐
    mocks.getUser.mockResolvedValueOnce({ data: { user: null } });
    expect((await save()).ok).toBe(false);
    mocks.getUser.mockResolvedValueOnce({
      data: { user: { id: 'guest', is_anonymous: true } },
    });
    expect((await save()).ok).toBe(false);
    mocks.getUser.mockResolvedValueOnce({
      data: { user: { id: 'demo', app_metadata: { demo: true } } },
    });
    expect((await save()).ok).toBe(false);
    expect(mocks.write).not.toHaveBeenCalled();
    expect(mocks.books).not.toHaveBeenCalled();
  });
});
