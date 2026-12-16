import { beforeEach, describe, expect, it, vi } from 'vitest';

import { editOfficialRecommendation } from './recommendationActions';

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  owner: vi.fn(),
  snapshot: vi.fn(),
  approved: vi.fn(),
  update: vi.fn(),
  updated: vi.fn(),
  refresh: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock('@/shared/config/supabase/server', () => ({
  createClient: () => ({
    auth: { getUser: mocks.user },
    from: () => profile,
  }),
}));
vi.mock('@/shared/config/supabase/anon', () => ({
  createAnonClient: () => ({ from: () => catalog }),
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({ from: () => state }),
}));
vi.mock('./getRecommendedCatalog', () => ({
  readRecommendationSnapshot: mocks.snapshot,
}));
vi.mock('next/cache', () => ({
  refresh: mocks.refresh,
  revalidatePath: mocks.revalidate,
}));

const profile = { select: vi.fn(), eq: vi.fn(), maybeSingle: mocks.owner };
profile.select.mockReturnValue(profile);
profile.eq.mockReturnValue(profile);

const catalog = {
  select: vi.fn(),
  eq: vi.fn(),
  or: vi.fn(),
  maybeSingle: vi.fn(),
  throwOnError: mocks.approved,
};
for (const method of [
  catalog.select,
  catalog.eq,
  catalog.or,
  catalog.maybeSingle,
]) {
  method.mockReturnValue(catalog);
}

const state = {
  update: mocks.update,
  eq: vi.fn(),
  select: vi.fn(),
  maybeSingle: vi.fn(),
  throwOnError: mocks.updated,
};
for (const method of [
  state.update,
  state.eq,
  state.select,
  state.maybeSingle,
]) {
  method.mockReturnValue(state);
}

describe('공식 추천 책 편집 권한과 저장', () => {
  const replacement = '765bdbc4-2e3f-4ded-a64d-a59436ff1e81';

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user.mockResolvedValue({ data: { user: { id: 'signed-in' } } });
    mocks.owner.mockResolvedValue({ data: { id: 'signed-in' } });
    mocks.snapshot.mockResolvedValue({ revision: 3, edits: {}, wishlist: [] });
    mocks.approved.mockResolvedValue({ data: { id: replacement } });
    mocks.updated.mockResolvedValue({ data: { revision: 4 } });
  });

  it('로그인하지 않았거나 공식 계정이 아니면 상태를 읽거나 변경하지 않는다', async () => {
    mocks.user.mockResolvedValueOnce({ data: { user: null } });
    mocks.owner.mockResolvedValueOnce({ data: null });

    expect(
      (
        await editOfficialRecommendation('recommendation-1', 3, {
          kind: 'hide',
        })
      ).error
    ).toContain('공식 서재 주인');
    expect(
      (
        await editOfficialRecommendation('recommendation-1', 3, {
          kind: 'hide',
        })
      ).error
    ).toContain('공식 서재 주인');
    expect(profile.eq).toHaveBeenCalledWith('id', 'signed-in');
    expect(profile.eq).toHaveBeenCalledWith('username', 'page0127');
    expect(mocks.snapshot).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('공식 계정 검사에 앞서 데모 계정의 쓰기를 막는다', async () => {
    mocks.user.mockResolvedValueOnce({
      data: { user: { id: 'signed-in', app_metadata: { demo: true } } },
    });
    const result = await editOfficialRecommendation('recommendation-1', 3, {
      kind: 'hide',
    });
    expect(result.error).toContain('공식 서재 주인');
    expect(mocks.owner).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('공용 도서에서 승인된 판본만 저장하며 읽기 기록은 고치지 않는다', async () => {
    const choice = {
      kind: 'replace' as const,
      slot: 0,
      catalogId: replacement,
    };
    mocks.approved.mockResolvedValueOnce({ data: null });
    expect(
      (await editOfficialRecommendation('recommendation-1', 3, choice)).error
    ).toContain('공개 도서');
    expect(mocks.update).not.toHaveBeenCalled();

    expect(
      await editOfficialRecommendation('recommendation-1', 3, choice)
    ).toEqual({});
    expect(catalog.eq).toHaveBeenCalledWith('review_status', 'approved');
    expect(catalog.or).toHaveBeenCalledWith('source.is.null,source.neq.manual');
    expect(mocks.update).toHaveBeenCalledWith({
      revision: 4,
      edits: { 'recommendation-1': { editions: { 0: replacement } } },
    });
    expect(state.eq).toHaveBeenCalledWith('revision', 3);
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it('독서 상태와 별개로 공개 도서 정보를 추천 목록에 직접 등록한다', async () => {
    mocks.approved.mockResolvedValueOnce({
      data: {
        id: replacement,
        title: '이미 완독한 책',
        source: 'yes24',
        provider_item_id: '123',
      },
    });
    expect(
      await editOfficialRecommendation('', 3, {
        kind: 'add',
        catalogId: replacement,
      })
    ).toEqual({});
    const [update] = mocks.update.mock.calls[0];
    const [id] = Object.keys(update.edits);
    expect(id).toMatch(/^added-/);
    expect(update.edits[id]).toMatchObject({
      addition: {
        book: {
          title: '이미 완독한 책',
          editions: [{ catalogId: replacement, yes24ItemId: '123' }],
        },
        at: expect.any(String),
      },
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it('이미 추천 중인 작품을 다시 추가하면 저장하지 않는다', async () => {
    const id = '93e3b30f-274e-4081-81ac-f752476cebb5';
    mocks.approved.mockResolvedValueOnce({
      data: {
        id,
        title: '이처럼 사소한 것들',
        source: 'yes24',
        provider_item_id: '123400303',
      },
    });
    expect(
      (await editOfficialRecommendation('', 3, { kind: 'add', catalogId: id }))
        .error
    ).toContain('이미 추천');
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('이미 같은 판본이 목록에 있으면 중복으로 교체하지 않는다', async () => {
    mocks.approved.mockResolvedValueOnce({
      data: { id: '38a555b5-dd1d-4fe6-bcab-5c4b6515b3f5' },
    });
    const result = await editOfficialRecommendation('recommendation-2', 3, {
      kind: 'replace',
      slot: 0,
      catalogId: '38a555b5-dd1d-4fe6-bcab-5c4b6515b3f5',
    });
    expect(result.error).toContain('이미');
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('다른 탭 저장이 먼저 끝나면 기존 편집 상태를 덮어쓰지 않는다', async () => {
    mocks.updated.mockResolvedValueOnce({ data: null });
    const result = await editOfficialRecommendation('recommendation-1', 3, {
      kind: 'hide',
    });
    expect(result.error).toContain('다른 곳');
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
