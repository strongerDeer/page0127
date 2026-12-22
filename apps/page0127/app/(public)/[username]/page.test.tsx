import { afterEach, describe, expect, it, vi } from 'vitest';

import { PublicLibraryLoadError } from '@/widgets/public-library/PublicLibraryLoadError';

import LibraryPage, { generateMetadata } from './page';

const read = vi.hoisted(() => vi.fn());
vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: read }) }) }),
  }),
}));
vi.mock('@/shared/config/supabase/renderDiagnostics', () => ({
  withSupabaseRenderDiagnostics: (
    _route: string,
    _phase: string,
    render: () => unknown
  ) => render(),
}));
vi.mock('@/shared/lib/auth/getCurrentUser', () => ({
  getCurrentUser: async () => null,
}));
vi.mock('@/entities/book', () => ({ getCurrentLibraryYear: () => 2026 }));
vi.mock('@/entities/book/server', () => ({}));
vi.mock('@/entities/book/api/getPublicShelfSummary', () => ({
  getPublicShelfCounts: async () => ({
    categories: [],
    totalBooks: 0,
    yearBooks: 0,
  }),
}));
vi.mock('@/entities/taste-analysis/api/getPublicTasteHistory', () => ({
  getLibraryTasteHistory: async () => [],
}));
vi.mock('@/widgets/public-library/api/getLibraryBooks', () => ({
  getLibraryBooksOrNull: async () => [],
}));
vi.mock('@/widgets/public-library/PublicLibraryContent', () => ({}));
vi.mock('@/widgets/public-library/PublicLibrarySkeleton', () => ({
  PublicLibrarySkeleton: () => null,
}));
vi.mock('@/features/daily-sentence', () => ({}));
vi.mock('@/features/growing-library/api/roomAccess', () => ({}));
vi.mock('@/entities/daily-sentence', () => ({}));
vi.mock('@/entities/quote/server', () => ({}));
vi.mock('@/entities/story/server', () => ({}));
vi.mock('@/entities/taste-test/server', () => ({}));
vi.mock('@/widgets/quote/ui/RandomQuoteCard', () => ({}));

afterEach(() => {
  vi.restoreAllMocks();
  read.mockReset();
});

describe.each(['page0127', 'reader'])('공개 서재 %s', (username) => {
  const props = {
    params: Promise.resolve({ username }),
    searchParams: Promise.resolve({ year: '2026' }),
  };

  it('조회 실패는 noindex와 같은 연도 재시도 화면이다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    read.mockResolvedValue({ data: null, error: { message: '[db-timeout]' } });
    expect(await generateMetadata(props)).toMatchObject({
      robots: { index: false, noimageindex: true },
    });
    const page = await LibraryPage(props);
    expect(page.type).toBe(PublicLibraryLoadError);
    expect(page.props).toMatchObject({
      retryHref: '/' + username + '?year=2026',
    });
  });

  it.each([null, { is_demo: true }])(
    '없거나 볼 수 없는 프로필은 404다 (%j)',
    async (data) => {
      read.mockResolvedValue({ data, error: null });
      await expect(generateMetadata(props)).rejects.toThrow(
        'NEXT_HTTP_ERROR_FALLBACK;404'
      );
      await expect(LibraryPage(props)).rejects.toThrow(
        'NEXT_HTTP_ERROR_FALLBACK;404'
      );
    }
  );

  it('정상 프로필의 검색 제외 설정을 유지하고 서재를 연다', async () => {
    read.mockResolvedValue({
      data: { id: 'test', username, search_indexable: false },
      error: null,
    });
    expect(await generateMetadata(props)).toMatchObject({
      title: username + '님의 서재 | page0127.',
      robots: { index: false, noimageindex: true },
    });
    expect((await LibraryPage(props)).type).not.toBe(PublicLibraryLoadError);
  });
});
