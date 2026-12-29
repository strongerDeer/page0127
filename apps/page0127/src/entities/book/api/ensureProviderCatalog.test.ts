import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  lookup: vi.fn(),
  lookupEditions: vi.fn(),
  detail: vi.fn(),
  insert: vi.fn(),
  spine: vi.fn(),
}));
vi.mock('@/shared/api/book-provider/checkYes24SpineOnServer', () => ({
  checkYes24SpineOnServer: mocks.spine,
}));
// 책등 주소 만들기(buildYes24SpineUrl)는 진짜를 쓴다 — 공급자 호출만 가짜로
vi.mock('@/shared/api/book-provider', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/book-provider')>()),
  getBookProvider: () => ({ getByIsbn: mocks.detail }),
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: (columns: string) => {
        if (columns === 'id')
          return { eq: () => ({ maybeSingle: mocks.lookup }) };
        const query = {
          eq: () => query,
          not: () => query,
          neq: () => query,
          limit: () => query,
          abortSignal: mocks.lookupEditions,
        };
        return query;
      },
      insert: mocks.insert,
    }),
  }),
}));
import { ensureProviderCatalog } from './ensureProviderCatalog';

beforeEach(() => {
  vi.resetAllMocks();
  mocks.lookup.mockResolvedValue({ data: null, error: null });
  mocks.lookupEditions.mockResolvedValue({ data: [], error: null });
  mocks.insert.mockResolvedValue({ error: null });
});
describe('서버의 공급자 도서 확인', () => {
  it('새 도서는 서버에서 얻은 공급자 메타데이터로만 승인한다', async () => {
    mocks.detail.mockResolvedValue({
      isbn: '9788936434120',
      title: '공급자가 확인한 제목',
      publisher: '공급자 출판사',
      series: { id: 310, name: '새 시리즈', volume: 2 },
      source: 'yes24',
      coverImage: 'https://image.yes24.com/goods/1/XL',
    });
    await ensureProviderCatalog('9788936434120');
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '공급자가 확인한 제목',
        series_name: '새 시리즈',
        series_publisher: '공급자 출판사',
        series_provider_id: 310,
        series_volume: 2,
        source: 'yes24',
        review_status: 'approved',
      })
    );
  });
  it('서점 쪽수를 함께 저장한다 — 없거나 0이면 비워 둔다', async () => {
    mocks.detail.mockResolvedValue({
      isbn: '9788936434120',
      title: '책',
      page: 268,
    });
    await ensureProviderCatalog('9788936434120');
    expect(mocks.insert.mock.calls[0][0]).toMatchObject({ page_count: 268 });

    mocks.insert.mockClear();
    mocks.detail.mockResolvedValue({
      isbn: '9788936434120',
      title: '책',
      page: 0,
    });
    await ensureProviderCatalog('9788936434120');
    expect(mocks.insert.mock.calls[0][0]).toMatchObject({ page_count: null });
  });
  it('공급자에 없는 도서는 임의 승인하지 않는다', async () => {
    mocks.detail.mockResolvedValue(null);
    await expect(ensureProviderCatalog('missing')).rejects.toThrow(/직접 등록/);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  const revisedVolume = {
    isbn: '9788936434120',
    title: '바다 탐정 12 개정판',
    author: '김하늘',
    publisher: '파도출판사',
    source: 'yes24',
  };
  const originalVolume = {
    title: '바다 탐정 12',
    author: '김하늘',
    series_name: '바다 탐정',
    series_publisher: '파도출판사',
    series_volume: 12,
    series_provider_id: 310,
  };

  it('시리즈 필드가 없는 개정판은 기존에 확인된 같은 권의 시리즈를 저장한다', async () => {
    mocks.detail.mockResolvedValue(revisedVolume);
    mocks.lookupEditions.mockResolvedValue({
      data: [originalVolume],
      error: null,
    });
    await ensureProviderCatalog(revisedVolume.isbn);
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        isbn: revisedVolume.isbn,
        series_name: '바다 탐정',
        series_provider_id: 310,
        series_volume: 12,
      })
    );
  });

  it('후보가 모호하거나 공급자 시리즈가 충돌하면 새 ISBN만 등록한다', async () => {
    mocks.detail.mockResolvedValue(revisedVolume);
    mocks.lookupEditions.mockResolvedValue({
      data: [originalVolume, { ...originalVolume, series_provider_id: 311 }],
      error: null,
    });
    await ensureProviderCatalog(revisedVolume.isbn);
    expect(mocks.insert.mock.lastCall?.[0]).toMatchObject({
      series_name: null,
    });

    mocks.lookupEditions.mockClear();
    mocks.detail.mockResolvedValue({
      ...revisedVolume,
      hasSeriesPayload: true,
    });
    await ensureProviderCatalog(revisedVolume.isbn);
    expect(mocks.lookupEditions).not.toHaveBeenCalled();
    expect(mocks.insert.mock.lastCall?.[0]).toMatchObject({
      series_name: null,
    });
  });

  it('구판 조회 실패 시 등록을 완료하고 다시 확인할 수 있게 둔다', async () => {
    mocks.detail.mockResolvedValue(revisedVolume);
    mocks.lookupEditions.mockResolvedValue({
      data: null,
      error: { code: 'offline' },
    });
    await ensureProviderCatalog(revisedVolume.isbn);
    expect(mocks.insert.mock.lastCall?.[0]).toMatchObject({
      isbn: revisedVolume.isbn,
      series_name: null,
      series_checked_at: null,
    });
  });
  it('이미 검증하거나 검수 중인 카탈로그는 덮어쓰지 않는다', async () => {
    mocks.lookup.mockResolvedValue({ data: { id: 'exists' }, error: null });
    await ensureProviderCatalog('existing');
    expect(mocks.detail).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  describe('withSpine — 책등도 서버에서 확인해 함께 저장', () => {
    const yes24Book = {
      isbn: '9788936434120',
      title: '논어',
      source: 'yes24',
      providerItemId: '123',
      coverImage: 'https://image.yes24.com/goods/123/XL',
    };
    const spineUrl = 'https://image.yes24.com/goods/123/SIDE/XL';

    it('진짜 책등이면 spine_image 를 함께 넣는다', async () => {
      mocks.detail.mockResolvedValue(yes24Book);
      mocks.spine.mockResolvedValue('real');
      await ensureProviderCatalog('9788936434120', { withSpine: true });
      expect(mocks.spine).toHaveBeenCalledWith(spineUrl);
      expect(mocks.insert).toHaveBeenCalledWith(
        expect.objectContaining({ spine_image: spineUrl })
      );
    });
    it('회색 대체 그림이거나 확인 실패면 비워 둔다', async () => {
      mocks.detail.mockResolvedValue(yes24Book);
      for (const check of ['none', 'error']) {
        mocks.insert.mockClear();
        mocks.spine.mockResolvedValue(check);
        await ensureProviderCatalog('9788936434120', { withSpine: true });
        expect(mocks.insert.mock.calls[0][0]).not.toHaveProperty('spine_image');
      }
    });
    it('옵션이 없으면(사용자 등록 길) 책등을 확인하지 않는다', async () => {
      mocks.detail.mockResolvedValue(yes24Book);
      await ensureProviderCatalog('9788936434120');
      expect(mocks.spine).not.toHaveBeenCalled();
      expect(mocks.insert.mock.calls[0][0]).not.toHaveProperty('spine_image');
    });
  });
});
