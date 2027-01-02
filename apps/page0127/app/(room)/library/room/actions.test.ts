import { beforeEach, describe, expect, it, vi } from 'vitest';

import { parseRoomAppearance } from '@/features/growing-library/model/roomAppearance';
import { readRoomAvatarLook } from '@/features/growing-library/model/roomAvatarLook';

import { saveRoomSettingsAction } from './actions';

import type { RoomSettingsChanges } from '@/features/growing-library/model/roomAppearance';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  appearance: vi.fn(),
  books: vi.fn(),
  write: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.refresh }));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/features/growing-library/api/getPublishedRoomAppearance', () => ({
  getPublishedRoomAppearance: mocks.appearance,
}));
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
    mocks.appearance.mockResolvedValue(parseRoomAppearance());
    mocks.books.mockResolvedValue([]);
    mocks.write.mockResolvedValue(true);
  });

  it.each(['completed', 'category', 'series'] as const)('책장 정렬 %s을 소품과 함께 보존하고 재입장 때 읽는다', async (shelfOrder) => {
    mocks.appearance.mockResolvedValueOnce(parseRoomAppearance({ decor: changes.decor }));
    expect(await saveRoomSettingsAction({ shelfOrder })).toEqual({ ok: true });
    expect(mocks.write).toHaveBeenCalledExactlyOnceWith('owner', {
      decor: { ...changes.decor, shelfOrder },
    });
    expect(parseRoomAppearance(mocks.write.mock.calls[0][1]).decor.shelfOrder).toBe(shelfOrder);
    expect(mocks.books).not.toHaveBeenCalled();
  });

  it('소품만 변경해도 주인이 저장한 정렬은 유지한다', async () => {
    mocks.appearance.mockResolvedValueOnce(parseRoomAppearance({ decor: { shelfOrder: 'series' } }));
    expect(await saveRoomSettingsAction({ decor: changes.decor })).toEqual({ ok: true });
    expect(mocks.write).toHaveBeenCalledExactlyOnceWith('owner', {
      decor: { ...changes.decor, shelfOrder: 'series' },
    });
  });

  it('알 수 없는 정렬이나 기존 설정 조회 실패는 저장하지 않는다', async () => {
    expect((await saveRoomSettingsAction({ shelfOrder: 'oops' } as unknown as RoomSettingsChanges)).ok).toBe(false);
    mocks.appearance.mockResolvedValueOnce({ ...parseRoomAppearance(), avatar: undefined });
    expect((await saveRoomSettingsAction({ shelfOrder: 'series' })).ok).toBe(false);
    expect(mocks.write).not.toHaveBeenCalled();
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
      hair: { woman: 'high-bun', man: 'curl' },
      hairColor: { woman: 'chestnut', man: 'dark-brown' },
      outfit: 'hoodie', outfitColor: 'burgundy', headphones: true,
    } as const;
    mocks.appearance.mockResolvedValueOnce(parseRoomAppearance({
      avatar: 'man', avatar_look: { outfit: 'hoodie', outfitColor: 'burgundy', headphones: true },
    }));
    expect(await saveRoomSettingsAction({ avatar: { gender: 'woman', look } })).toEqual({ ok: true });
    expect(mocks.write).toHaveBeenCalledExactlyOnceWith('owner', { avatar: 'woman', avatar_look: look });
    expect(parseRoomAppearance(mocks.write.mock.calls[0][1]).avatarLook).toEqual(look);
  });

  it('첫 설정에서도 새 헤어와 머리색은 저장하고 계절 의상은 유지한다', async () => {
    const look = readRoomAvatarLook({
      hair: { woman: 'waves', man: 'two-block' },
      hairColor: { woman: 'chestnut', man: 'dark-brown' },
    });
    expect(await saveRoomSettingsAction({ avatar: { gender: 'man', look } })).toEqual({ ok: true });
    expect(mocks.write).toHaveBeenCalledWith('owner', { avatar: 'man', avatar_look: look });
  });

  it.each([
    { hair: { woman: 'bob' } }, { hair: { woman: 'long' } }, { hair: { woman: 'pony' } },
    { hair: { man: 'buzz' } }, { hair: { man: 'regent' } }, { hair: { man: 'long' } },
    { hairColor: { woman: 'bleach-blonde' } }, { hairColor: { man: 'bleach-blonde' } },
    { outfit: 'summer' }, { outfit: 'hoodie' }, { outfit: 'berry' },
    { outfitColor: 'navy' }, { headphones: true },
  ])('직접 보낸 미공개 선택 %j은 다른 탭과 함께 거절한다', async (change) => {
    const look = { ...changes.avatar.look, ...change } as typeof changes.avatar.look;
    expect((await saveRoomSettingsAction({
      ...changes, avatar: { gender: 'man', look },
    })).ok).toBe(false);
    expect(mocks.write).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('기존 미공개 헤어와 머리색을 보존한 채 다른 항목을 변경할 수 있다', async () => {
    const previous = parseRoomAppearance({
      avatar: 'woman',
      avatar_look: {
        hair: { woman: 'pony', man: 'long' },
        hairColor: { woman: 'bleach-blonde' },
      },
    });
    mocks.appearance.mockResolvedValueOnce(previous);
    const look = {
      ...previous.avatarLook,
      hairColor: { ...previous.avatarLook.hairColor, man: 'chestnut' as const },
    };
    expect(await saveRoomSettingsAction({ avatar: { gender: 'man', look } })).toEqual({ ok: true });
    expect(mocks.write).toHaveBeenCalledWith('owner', { avatar: 'man', avatar_look: look });
  });

  it('이전 클라이언트가 의상·헤드폰을 생략해도 서버의 기존 값을 보존한다', async () => {
    const previous = parseRoomAppearance({
      avatar: 'woman', avatar_look: { hair: { man: 'part' }, outfit: 'cream', outfitColor: 'sage', headphones: true },
    });
    mocks.appearance.mockResolvedValueOnce(previous);
    const hair = { woman: 'waves', man: 'part' } as const;
    const look = { hair: { woman: hair.woman } } as typeof changes.avatar.look;
    expect((await saveRoomSettingsAction({ avatar: { gender: 'woman', look } })).ok).toBe(true);
    expect(mocks.write).toHaveBeenCalledWith('owner', {
      avatar: 'woman', avatar_look: { ...previous.avatarLook, hair },
    });
  });

  it('기존 설정을 확인할 수 없을 때 기본값으로 덮어쓰지 않는다', async () => {
    mocks.appearance.mockResolvedValueOnce({ ...parseRoomAppearance(), avatar: undefined });
    expect((await save()).ok).toBe(false);
    expect(mocks.write).not.toHaveBeenCalled();
  });

  it('완독 조건만으로 미공개 변형을 새로 고를 수 없지만 기존 선택은 보존한다', async () => {
    const decor = { ...changes.decor, choices: { mug: 'mug-cream' } };
    mocks.books.mockResolvedValue(Array.from({ length: 16 }, (_, i) => ({
      id: String(i), isbn: String(i), status: 'completed', title: String(i),
    })));
    expect((await saveRoomSettingsAction({ decor })).ok).toBe(false);
    expect(mocks.write).not.toHaveBeenCalled();
    mocks.appearance.mockResolvedValueOnce(parseRoomAppearance({ decor }));
    expect((await saveRoomSettingsAction({ decor })).ok).toBe(true);
    expect(mocks.write).toHaveBeenCalledWith('owner', { decor });
  });

  it('스타일만 변경하면 다른 설정과 책 목록을 건드리지 않는다', async () => {
    await saveRoomSettingsAction({ style: 'blue' });
    expect(mocks.appearance).not.toHaveBeenCalled();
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
    expect(mocks.appearance).not.toHaveBeenCalled();
    expect(mocks.books).not.toHaveBeenCalled();
  });
});
