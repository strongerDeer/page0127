import { beforeEach, describe, expect, it, vi } from 'vitest';

import { saveRoomSnapshotAction } from './snapshotActions';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  store: vi.fn(),
  verify: vi.fn(),
  photo: vi.fn(),
  appearance: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('next/cache', () => ({ refresh: mocks.refresh }));
vi.mock('@/features/growing-library/api/getPublishedRoomAppearance', () => ({
  getPublishedRoomAppearance: mocks.appearance,
}));
vi.mock('@/features/growing-library/api/getRoomSnapshot', () => ({
  getRoomSnapshot: mocks.photo,
}));
vi.mock('@/features/growing-library/api/verifyRoomExport', () => ({
  verifyRoomExport: mocks.verify,
}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock('server-only', () => ({}));
// 공개 스위치는 테스트마다 정한다 — 실제 값(roomAccess.ts)과 상관없이 열림·잠김을 모두 검사한다.
const access = vi.hoisted(() => ({ open: false }));
vi.mock('@/features/growing-library/api/roomAccess', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/growing-library/api/roomAccess')>();
  return {
    ...actual,
    canAccessGrowingLibrary: async (viewer: Parameters<typeof actual.growingLibraryAccess>[0]) =>
      actual.growingLibraryAccess(viewer, access.open).use,
    canViewGrowingLibrary: async (viewer: Parameters<typeof actual.growingLibraryAccess>[0]) =>
      actual.growingLibraryAccess(viewer, access.open).view,
  };
});
vi.mock('@/features/growing-library/api/storeRoomSnapshot', () => ({
  storeRoomSnapshot: mocks.store,
}));

const image = (type = 'image/webp', size = 1000) =>
  new File([new Uint8Array(size)], 'room.webp', { type });
const form = (overrides: Record<string, FormDataEntryValue> = {}) => {
  const data = new FormData();
  data.set('key', 'v1-abc123');
  data.set('ownerId', 'owner');
  data.set('previous', '');
  data.set('style', 'blue');
  data.set('avatar', '');
  data.set('ids', '["b1"]');
  data.set('thumb', image());
  data.set('wide', image());
  for (const [name, value] of Object.entries(overrides)) data.set(name, value);
  return data;
};

describe('내 방 사진 저장', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    access.open = false;
    vi.stubEnv('ADMIN_EMAILS', 'admin@example.test');
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'owner', email: 'admin@example.test' } } });
    mocks.store.mockResolvedValue(true);
    mocks.photo.mockResolvedValue({ key: null, urls: null });
    mocks.appearance.mockResolvedValue({ style: 'blue', avatar: null });
    mocks.verify.mockResolvedValue(true);
  });

  it('로그인한 주인 폴더에 두 장을 올리고 열쇠를 남긴다', async () => {
    expect(await saveRoomSnapshotAction(form())).toEqual({ ok: true });
    const [userId, key, files] = mocks.store.mock.calls[0];
    expect(userId).toBe('owner');
    expect(mocks.verify).toHaveBeenCalledWith('owner', ['b1']);
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(key).toBe('v1-abc123');
    expect(files.thumb.type).toBe('image/webp');
    expect(files.wide.type).toBe('image/webp');
  });

  it('사파리처럼 webp를 못 만들면 jpeg도 받는다', async () => {
    expect(
      await saveRoomSnapshotAction(form({ thumb: image('image/jpeg'), wide: image('image/jpeg') }))
    ).toEqual({ ok: true });
  });

  it('비로그인·익명·체험 계정은 올릴 수 없다', async () => {
    mocks.getUser.mockResolvedValueOnce({ data: { user: null } });
    expect((await saveRoomSnapshotAction(form())).ok).toBe(false);
    mocks.getUser.mockResolvedValueOnce({ data: { user: { id: 'anon', is_anonymous: true } } });
    expect((await saveRoomSnapshotAction(form())).ok).toBe(false);
    mocks.getUser.mockResolvedValueOnce({ data: { user: { id: 'demo', app_metadata: { demo: true } } } });
    expect((await saveRoomSnapshotAction(form())).ok).toBe(false);
    expect(mocks.store).not.toHaveBeenCalled();
  });

  it('잠겨 있으면(관리자만) 일반 회원 사진을 받지 않는다', async () => {
    mocks.getUser.mockResolvedValueOnce({ data: { user: { id: 'member', email: 'member@example.test' } } });
    expect((await saveRoomSnapshotAction(form())).ok).toBe(false);
    expect(mocks.store).not.toHaveBeenCalled();
  });

  it('열리면 일반 회원도 자기 방 사진을 올린다', async () => {
    access.open = true;
    mocks.getUser.mockResolvedValueOnce({ data: { user: { id: 'member', email: 'member@example.test' } } });
    expect(await saveRoomSnapshotAction(form({ownerId: 'member'}))).toEqual({ ok: true });
    expect(mocks.store.mock.calls[0][0]).toBe('member');
  });

  it('그림이 아니거나 너무 크거나 열쇠가 이상하면 받지 않는다', async () => {
    expect((await saveRoomSnapshotAction(form({ thumb: image('image/png') }))).ok).toBe(false);
    expect((await saveRoomSnapshotAction(form({ wide: image('image/webp', 2_000_001) }))).ok).toBe(false);
    expect((await saveRoomSnapshotAction(form({ key: '../x' }))).ok).toBe(false);
    expect((await saveRoomSnapshotAction(form({ thumb: 'text' }))).ok).toBe(false);
    expect(mocks.store).not.toHaveBeenCalled();
  });

  it('다른 계정·비공개 전환·이전 장면은 업로드하지 않는다', async () => {
    expect((await saveRoomSnapshotAction(form({ownerId: 'other'}))).ok).toBe(false);
    expect((await saveRoomSnapshotAction(form({ids: 'broken'}))).ok).toBe(false);
    mocks.verify.mockResolvedValueOnce(false);
    expect((await saveRoomSnapshotAction(form())).ok).toBe(false);
    expect((await saveRoomSnapshotAction(form({style: 'brown'}))).ok).toBe(false);
    mocks.photo.mockResolvedValueOnce({ key: 'v1-newer' });
    expect(await saveRoomSnapshotAction(form())).toEqual({ ok: false, stale: true });
    expect(mocks.store).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('다른 창에서 동일한 사진을 이미 저장했다면 중복 저장하지 않는다', async () => {
    mocks.photo.mockResolvedValueOnce({key: 'v1-abc123', urls: {wide: 'current'}});
    expect((await saveRoomSnapshotAction(form())).ok).toBe(true);
    expect(mocks.store).not.toHaveBeenCalled();
  });

  it('저장이 실패하면 실패로 알린다', async () => {
    mocks.store.mockResolvedValueOnce(false);
    expect((await saveRoomSnapshotAction(form())).ok).toBe(false);
  });
});
