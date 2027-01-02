import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { PrivateLibraryProfile } from '@/widgets/public-library/PrivateLibraryProfile';
import { PublicLibraryContent } from '@/widgets/public-library/PublicLibraryContent';
import { PublicLibraryLoadError } from '@/widgets/public-library/PublicLibraryLoadError';

import LibraryPage, { generateMetadata } from './page';

import type { ComponentProps, ReactElement } from 'react';

const {
  privateAccess,
  pendingRequest,
  read,
  bookList,
  tasteHistory,
  currentUser,
  privateBooks,
  publicTaste,
  dailySentences,
  badgeActivity,
} = vi.hoisted(() => ({
  privateAccess: vi.fn(),
  pendingRequest: vi.fn(),
  read: vi.fn(),
  bookList: vi.fn(),
  tasteHistory: vi.fn(async () => [] as unknown[]),
  currentUser: vi.fn(),
  privateBooks: vi.fn(),
  publicTaste: vi.fn(),
  dailySentences: vi.fn(),
  badgeActivity: vi.fn(),
}));
vi.mock('@/widgets/public-library/OwnerSection', () => ({
  OwnerSection: () => null,
}));
vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => {
    const query = {
      from: () => query,
      select: () => query,
      range: async () => ({ data: [], error: null }),
      eq: () => query,
      limit: () => ({ maybeSingle: async () => ({ data: null }) }),
      maybeSingle: read,
      not: async () => ({ count: 0 }),
      order: () => ({
        order: () => query,
        range: async () => ({ data: [], error: null }),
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
  getLibraryTasteHistory: tasteHistory,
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
vi.mock('@/entities/profile/api/getLibraryAccess', () => ({
  canReadPrivateLibrary: privateAccess,
  getLibraryFollowRequest: pendingRequest,
  getPrivateLibraryGoal: async () => null,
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

afterEach(() => {
  vi.restoreAllMocks();
  read.mockReset();
  tasteHistory.mockClear();
  for (const mock of [
    privateAccess,
    pendingRequest,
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

const renderShelf = async (section?: string) => {
  const page = await LibraryPage({
    params: Promise.resolve({ username: 'reader' }),
    searchParams: Promise.resolve({
      year: '2026',
      ...(section ? { section } : {}),
    }),
  });
  const content = page.props.children[2].props.children;
  return (await content.type(content.props)) as ReactElement<
    ComponentProps<typeof PublicLibraryContent>
  >;
};

describe('서재 본문 조회', () => {
  it('비공개 서재의 비회원과 미승인 회원에게 책 목록을 요청하지 않는다', async () => {
    const props = {
      params: Promise.resolve({ username: 'reader' }),
      searchParams: Promise.resolve({}),
    };
    read.mockResolvedValue({
      data: { id: 'reader-id', username: 'reader', library_is_private: true },
      error: null,
    });
    currentUser.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'visitor' });
    privateAccess.mockResolvedValue(false);
    pendingRequest.mockResolvedValue(true);
    expect(await generateMetadata(props)).toMatchObject({ robots: { index: false } });
    expect((await LibraryPage(props)).type).toBe(PrivateLibraryProfile);
    const requested = await LibraryPage(props);
    expect(requested.type).toBe(PrivateLibraryProfile);
    expect(requested.props.requested).toBe(true);
    expect(bookList).not.toHaveBeenCalled();
    expect(tasteHistory).not.toHaveBeenCalled();
  });

  it.each([
    ['reader-id', true],
    ['visitor-id', true],
    [undefined, true],
    [undefined, false],
  ])(
    '공개 결과를 별도 슬롯에 표시한다 (보는 사람 %s, 공개 %s)',
    async (viewer, isPublic) => {
      read.mockResolvedValue({
        data: { id: 'reader-id', username: 'reader' },
        error: null,
      });
      currentUser.mockResolvedValue(viewer ? { id: viewer } : null);
      bookList.mockResolvedValue([]);
      dailySentences.mockResolvedValue([]);
      privateBooks.mockResolvedValue([]);
      const result = { slug: 'habit', name: '읽기가 습관이 된 사람' };
      publicTaste.mockResolvedValue(isPublic ? result : null);

      const page = await renderShelf();
      await page.props.profileDetails;
      expect(publicTaste).not.toHaveBeenCalled();
      const slot = (
        page.props.tasteTestBadge as ReactElement<{
          children: ReactElement<{ ownerId: string }>;
        }>
      ).props.children;
      const render = slot.type as (
        props: typeof slot.props
      ) => Promise<ReactElement | null>;
      const badge = await render(slot.props);
      expect(publicTaste).toHaveBeenCalledWith('reader-id');
      expect(badge?.props ?? null).toEqual(isPublic ? { result } : null);
    }
  );

  it('승인된 팔로워의 배지는 승인 세션으로 공개 유형만 요청한다', async () => {
    read.mockResolvedValue({
      data: { id: 'reader-id', username: 'reader', library_is_private: true },
      error: null,
    });
    currentUser.mockResolvedValue({ id: 'approved' });
    privateAccess.mockResolvedValue(true);
    bookList.mockResolvedValue([]);
    const result = { slug: 'collector', name: '테스트 유형' };
    publicTaste.mockResolvedValue(result);
    const page = await renderShelf();
    const slot = (page.props.tasteTestBadge as ReactElement<{ children: ReactElement }>).props.children;
    const render = slot.type as (props: unknown) => Promise<ReactElement | null>;
    expect((await render(slot.props))?.props).toEqual({ result });
    expect(publicTaste).toHaveBeenCalledWith('reader-id', true);
    expect(privateBooks).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    '프로필은 최신 분석의 요약만 전달한다 (본인 %s)',
    async (owner) => {
      read.mockResolvedValue({
        data: { id: 'reader-id', username: 'reader' },
        error: null,
      });
      currentUser.mockResolvedValue(owner ? { id: 'reader-id' } : null);
      dailySentences.mockResolvedValue([]);
      privateBooks.mockResolvedValue([]);
      publicTaste.mockResolvedValue(null);
      const book = createTestBook({ user_id: 'reader-id', title: '현재 제목' });
      const hidden = createTestBook({ user_id: 'reader-id', is_public: false });
      bookList.mockResolvedValue(owner ? [book, hidden] : [book]);
      tasteHistory.mockResolvedValueOnce([
        {
          id: 'latest',
          personality_type: '유형',
          headline: '나의 취향',
          liked_topics: ['소설'],
          evidence: [hidden, book].map((b) => ({
            book_id: b.id,
            title: '이전 제목',
            reason: '분석 원문',
            topics: ['소설'],
          })),
        },
        { id: 'old', headline: '지난 분석' },
      ]);
      const shelf = await renderShelf();
      const details = await shelf.props.profileDetails;
      expect(tasteHistory).toHaveBeenCalledWith('reader-id');
      expect(details.taste).toMatchObject({
        headline: '나의 취향',
        topics: ['소설'],
      });
      expect(details.taste).not.toHaveProperty('books');
      const payload = JSON.stringify(details);
      for (const text of [hidden.id, '이전 제목', '분석 원문', '지난 분석'])
        expect(payload).not.toContain(text);
    }
  );

  it.each(['notes', 'taste'])(
    '방문자가 %s를 직접 요청해도 내 기록을 불러오지 않는다',
    async (section) => {
      read.mockResolvedValue({
        data: { id: 'reader-id', username: 'reader' },
        error: null,
      });
      currentUser.mockResolvedValue({ id: 'guest' });
      bookList.mockResolvedValue([]);
      privateBooks.mockResolvedValue([]);
      const page = await renderShelf(section);
      expect(page.props.sectionSlot).toBeNull();
      expect(page.props.sentenceData).toBeUndefined();
      expect(dailySentences).not.toHaveBeenCalled();
    }
  );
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

  it.each(['shelf', 'stats', 'notes', 'taste'])(
    '%s 진입 시 문장·배지를 기다리지 않고 주인에게 모든 탭을 제공한다',
    async (section) => {
      read.mockResolvedValue({
        data: { id: 'reader-id', username: 'reader' },
        error: null,
      });
      currentUser.mockResolvedValue({ id: 'reader-id' });
      const book = createTestBook({ title: '시험용 책', status: 'completed' });
      bookList.mockResolvedValue([book]);
      const sentences = Promise.withResolvers<[]>();
      const badges = Promise.withResolvers<undefined>();
      dailySentences.mockReturnValue(sentences.promise);
      badgeActivity.mockReturnValue(badges.promise);

      const shelf = await renderShelf(section);
      expect(Object.keys(shelf.props.sectionSlot ?? {})).toEqual([
        'taste',
        'notes',
      ]);
      expect(shelf.type).toBe(PublicLibraryContent);
      expect(shelf.props.books).toEqual([book]);
      expect(shelf.props.badgeActivity).toBe(badges.promise);
      expect(dailySentences).toHaveBeenCalledTimes(1);
      expect(privateBooks).not.toHaveBeenCalled();

      expect(publicTaste).not.toHaveBeenCalled();
      sentences.resolve([]);
      badges.resolve(undefined);
      await expect(shelf.props.sentenceData).resolves.toMatchObject({
        draws: [],
        todaySlot: null,
      });
      await expect(shelf.props.profileDetails).resolves.toMatchObject({
        analyzableBookCount: expect.any(Number),
      });
    }
  );
});
