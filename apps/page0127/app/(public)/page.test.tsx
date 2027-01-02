import { renderToStaticMarkup } from 'react-dom/server';

import { afterEach, expect, it, vi } from 'vitest';

import Home from './page';

const { after, cover, currentUser, lookup, readerShelf, redirect } = vi.hoisted(
  () => ({
    after: vi.fn(),
    cover: vi.fn(),
    currentUser: vi.fn(),
    lookup: vi.fn(),
    readerShelf: vi.fn(),
    redirect: vi.fn((path: string): never => {
      throw new Error(path);
    }),
  })
);

vi.mock('next/navigation', () => ({ redirect }));
vi.mock('next/server', () => ({ after }));
vi.mock('server-only', () => ({}));
vi.mock('@/shared/lib/auth/getCurrentUser', () => ({
  getCurrentUser: currentUser,
}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => {
    const profiles = {
      from: () => profiles,
      select: () => profiles,
      eq: () => profiles,
      maybeSingle: lookup,
    };
    return profiles;
  },
}));
vi.mock('@/entities/banner/api/getActiveCoverTheme', () => ({
  getActiveCover: async () => cover(),
}));
vi.mock('@/entities/banner/api/getActiveHeroSlides', () => ({
  getActiveHeroSlides: async () => [],
}));
vi.mock('@/entities/book/api/getStoryBooks', () => ({
  getStoryBooks: async () => [],
}));
vi.mock('@/entities/book-calendar/api/getBookEvents', () => ({
  getPublishedBookEvents: async () => [],
}));
vi.mock('@/features/daily-sentence/api/getTodaySentenceState', () => ({
  getTodaySentenceState: vi.fn(),
}));
vi.mock('@/features/daily-sentence', () => ({ CarrotBookmark: () => null }));
vi.mock('@/widgets/home/api/getHomeStories', () => ({
  getHomeStories: async () => [],
}));
vi.mock('@/widgets/home/api/getReaderShelf', () => ({
  getReaderShelf: readerShelf,
}));

const member = {
  username: 'reader',
  nickname: '독자',
  onboarded_at: '2026-12-31',
};
const login = () => currentUser.mockResolvedValue({ id: 'reader-id' });
const renderHome = async () => renderToStaticMarkup(await Home());

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it('프로필 조회 실패에서 초기 설정으로 보내지 않고, 다시 불러온 요청에서는 내 서재를 표시한다', async () => {
  login();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  lookup
    .mockResolvedValueOnce({ data: null, error: { message: 'db-timeout' } })
    .mockResolvedValueOnce({ data: member, error: null });
  readerShelf.mockResolvedValue(null);

  const incomplete = await renderHome();
  expect(incomplete).toContain('내 서재 다시 불러오기');
  expect(incomplete).toContain('전시·도서전 일정');
  expect(incomplete).not.toContain('내 서재 만들기');
  expect(redirect).not.toHaveBeenCalled();
  expect(lookup).toHaveBeenCalledTimes(1);
  expect(readerShelf).not.toHaveBeenCalled();

  const recovered = await renderHome();
  expect(recovered).toContain('내 서재 가기');
  expect(recovered).toContain('href="/reader"');
  expect(recovered).not.toContain('내 서재 다시 불러오기');
  expect(readerShelf).toHaveBeenCalledExactlyOnceWith('reader-id');
  expect(lookup).toHaveBeenCalledTimes(2);
});

it.each([null, { ...member, onboarded_at: null }])(
  '정상적으로 조회된 미등록·미완료 프로필은 초기 설정으로 보낸다',
  async (profile) => {
    login();
    redirect.mockImplementation((path) => {
      throw new Error(path);
    });
    lookup.mockResolvedValue({ data: profile, error: null });

    await expect(Home()).rejects.toThrow('/onboarding');
    expect(redirect).toHaveBeenCalledExactlyOnceWith('/onboarding');
    expect(readerShelf).not.toHaveBeenCalled();
  }
);

it('비회원은 프로필을 조회하지 않고 공개 홈을 본다', async () => {
  currentUser.mockResolvedValue(null);
  readerShelf.mockResolvedValue(null);
  const html = await renderHome();
  expect(html).toContain('내 서재 만들기');
  expect(html).not.toContain('내 서재 다시 불러오기');
  expect(lookup).not.toHaveBeenCalled();
  expect(readerShelf).toHaveBeenCalledExactlyOnceWith(null);
  expect(redirect).not.toHaveBeenCalled();
});

it('표지와 공식 서재 조회가 끝나기 전에 기본 앞표지와 홈 링크를 렌더링한다', async () => {
  vi.useFakeTimers();
  currentUser.mockResolvedValue(null);
  cover.mockImplementation(() => new Promise(() => {}));
  readerShelf.mockImplementation(() => new Promise(() => {}));
  const html = renderHome();
  await vi.advanceTimersByTimeAsync(500);
  await expect(html).resolves.toContain('내 서재 만들기');
  expect(after).toHaveBeenCalledOnce();
  expect(readerShelf).toHaveBeenCalledExactlyOnceWith(null);
});
