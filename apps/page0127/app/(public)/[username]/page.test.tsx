import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { PublicLibraryContent } from '@/widgets/public-library/PublicLibraryContent';
import { PublicLibraryLoadError } from '@/widgets/public-library/PublicLibraryLoadError';

import LibraryPage, { generateMetadata } from './page';

import type { ComponentProps, ReactElement } from 'react';

const {
  read,
  bookList,
  currentUser,
  privateBooks,
  publicTaste,
  dailySentences,
  badgeActivity,
} = vi.hoisted(() => ({
  read: vi.fn(),
  bookList: vi.fn(),
  currentUser: vi.fn(),
  privateBooks: vi.fn(),
  publicTaste: vi.fn(),
  dailySentences: vi.fn(),
  badgeActivity: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => {
    const query = {
      from: () => query,
      select: () => query,
      eq: () => query,
      maybeSingle: read,
      not: async () => ({ count: 0 }),
      order: () => ({
        limit: () => ({ maybeSingle: async () => ({ data: null }) }),
      }),
    };
    return query;
  },
}));
vi.mock('@/shared/config/supabase/renderDiagnostics', () => ({
  withSupabaseRenderDiagnostics: (
    _route: string,
    _phase: string,
    render: () => unknown
  ) => render(),
}));
vi.mock('@/shared/lib/auth/getCurrentUser', () => ({
  getCurrentUser: currentUser,
}));
vi.mock('@/shared/lib/aiUsage', () => ({
  checkUsageLimit: async () => ({ remaining: 0 }),
}));
vi.mock('@/entities/book', () => ({
  getCurrentLibraryYear: () => 2026,
  getSeoulToday: () => '2026-12-28',
  mergeByCompletedDate: (books: unknown[]) => books,
}));
vi.mock('@/entities/book/server', () => ({}));
vi.mock('@/entities/book/api/getMaskedPrivateBooks', () => ({
  getPrivateCompletedBookRows: privateBooks,
}));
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
  getLibraryBooksOrNull: bookList,
}));
vi.mock('@/widgets/public-library/PublicLibraryContent', () => ({
  PublicLibraryContent: () => null,
}));
vi.mock('@/widgets/public-library/api/getLibraryRecordStats', () => ({
  getLibraryRecordStats: () => ({ overallStats: {}, maskedBooks: [] }),
}));
vi.mock('@/widgets/public-library/api/getRecommendedCatalog', () => ({
  loadRecommendationShelf: async () => null,
}));
vi.mock('@/widgets/public-library/PublicLibrarySkeleton', () => ({
  PublicLibrarySkeleton: () => null,
}));
vi.mock('@/features/daily-sentence', () => ({
  CarrotSproutSvg: () => null,
  DailySentenceCard: () => null,
}));
vi.mock('@/features/growing-library/api/roomAccess', () => ({
  canAccessGrowingLibrary: async () => false,
  canViewGrowingLibrary: async () => false,
}));
vi.mock('@/entities/follow/api/getFollowSnapshot', () => ({
  getFollowSnapshot: async () => null,
}));
vi.mock('@/entities/profile/api/getReadingGoals', () => ({
  getReadingGoalHistory: async () => [],
}));
vi.mock('@/features/badge/api/getBadgeActivity', () => ({
  getBadgeActivity: badgeActivity,
}));
vi.mock('@/features/badge/api/getSealedBadges', () => ({
  getSealedBadges: async () => [],
}));
vi.mock('@/entities/daily-sentence', () => ({
  getDailySentences: dailySentences,
  hasDailySentences: async () => false,
}));
vi.mock('@/entities/quote/server', () => ({
  getSentenceMonthCounts: async () => ({}),
}));
vi.mock('@/entities/story/server', () => ({}));
vi.mock('@/entities/taste-test/server', () => ({
  getPublicTasteTestResult: publicTaste,
}));
vi.mock('@/widgets/quote/ui/RandomQuoteCard', () => ({
  RandomQuoteCard: () => null,
}));

afterEach(() => {
  vi.restoreAllMocks();
  read.mockReset();
  for (const mock of [
    bookList,
    currentUser,
    privateBooks,
    publicTaste,
    dailySentences,
    badgeActivity,
  ]) {
    mock.mockReset();
  }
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
    bookList.mockResolvedValue([]);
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

const renderShelf = async () => {
  const page = await LibraryPage({
    params: Promise.resolve({ username: 'reader' }),
    searchParams: Promise.resolve({ year: '2026' }),
  });
  const content = page.props.children[2].props.children;
  return (await content.type(content.props)) as ReactElement<
    ComponentProps<typeof PublicLibraryContent>
  >;
};

describe('서재 본문 조회', () => {
  it('목록 실패 안내를 비공개 권수보다 먼저 반환하고 다음 요청에서 복구한다', async () => {
    read.mockResolvedValue({
      data: { id: 'reader-id', username: 'reader' },
      error: null,
    });
    privateBooks
      .mockReturnValueOnce(new Promise(() => {}))
      .mockResolvedValue([]);
    bookList.mockResolvedValueOnce(null).mockResolvedValue([]);
    badgeActivity.mockResolvedValue(undefined);
    publicTaste.mockResolvedValue(null);

    const failed = await renderShelf();
    expect(failed.type).toBe(PublicLibraryLoadError);
    expect(failed.props).toHaveProperty(
      'message',
      '책 목록을 불러오지 못했어요.'
    );
    expect(failed.props).toHaveProperty('retryHref', '/reader?year=2026');
    expect(badgeActivity).not.toHaveBeenCalled();

    const recovered = await renderShelf();
    expect(recovered.type).toBe(PublicLibraryContent);
    expect(recovered.props.books).toEqual([]);
    expect(bookList).toHaveBeenCalledTimes(2);
  });

  it('공개 성향·문장·배지 조회가 끝나기 전에도 소유자의 책장을 반환한다', async () => {
    read.mockResolvedValue({
      data: { id: 'reader-id', username: 'reader' },
      error: null,
    });
    currentUser.mockResolvedValue({ id: 'reader-id' });
    const book = createTestBook({ title: '시험용 책', status: 'completed' });
    bookList.mockResolvedValue([book]);
    const taste = Promise.withResolvers<null>();
    const sentences = Promise.withResolvers<[]>();
    const badges = Promise.withResolvers<undefined>();
    publicTaste.mockReturnValue(taste.promise);
    dailySentences.mockReturnValue(sentences.promise);
    badgeActivity.mockReturnValue(badges.promise);

    const shelf = await renderShelf();
    expect(shelf.type).toBe(PublicLibraryContent);
    expect(shelf.props.books).toEqual([book]);
    expect(shelf.props.badgeActivity).toBe(badges.promise);
    expect(dailySentences).toHaveBeenCalledTimes(1);
    expect(privateBooks).not.toHaveBeenCalled();

    taste.resolve(null);
    sentences.resolve([]);
    badges.resolve(undefined);
    await expect(shelf.props.sentenceData).resolves.toMatchObject({
      draws: [],
      todaySlot: null,
    });
    await expect(shelf.props.profileDetails).resolves.toMatchObject({
      publicTasteTest: null,
    });
  });
});
