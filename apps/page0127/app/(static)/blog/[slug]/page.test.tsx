import { renderToStaticMarkup } from 'react-dom/server';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import StoryError from './error';
import StoryPage, { generateMetadata } from './page';

const db = vi.hoisted(() => ({ eq: vi.fn(), read: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ unstable_cache: (read: unknown) => read }));
vi.mock('@/shared/config/supabase/anon', () => ({
  createAnonClient: () => ({
    from: () => ({
      select: () => ({ eq: db.eq, maybeSingle: db.read }),
    }),
  }),
}));
vi.mock('@sentry/nextjs', () => ({
  withScope: (run: (scope: unknown) => unknown) =>
    run({ setTag: vi.fn(), setContext: vi.fn() }),
}));
vi.mock('@repo/ui', () => ({ PageContainer: 'main', Button: 'button' }));
vi.mock('@/entities/story/ui/StoryView', () => ({ StoryView: () => null }));
vi.mock('@/features/story-my-record', () => ({ MyRecordBlock: () => null }));
vi.mock('@/features/story-reactions', () => ({ StoryReactions: () => null }));
vi.mock('@/widgets/story', () => ({
  getLinkCards: async () => ({}),
  getOfficialShelfBookHref: async () => null,
  StoryArticle: ({ story }: { story: { body: string } }) => (
    <article>{story.body}</article>
  ),
  MoreStories: () => null,
}));

const props = { params: Promise.resolve({ slug: 'sample' }) };
const published = {
  data: {
    id: 'test',
    slug: 'sample',
    title: '공개 글',
    body: '공개 본문',
    updated_at: '2026-01-01T00:00:00Z',
  },
  error: null,
};
const timeout = { data: null, error: { message: 'AbortError: [db-timeout]' } };

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://mock.invalid');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'mock');
  db.eq.mockReturnThis();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('공개 글 상세', () => {
  it('공개 글만 조회하고 숨긴 글과 없는 글은 본문과 메타데이터 모두 404다', async () => {
    db.read.mockResolvedValue({ data: null, error: null });
    await expect(generateMetadata(props)).rejects.toThrow(
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
    await expect(StoryPage(props)).rejects.toThrow(
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
    expect(db.eq).toHaveBeenCalledWith('is_published', true);
  });

  it('시간 초과는 본문에서 던지고 같은 주소의 다음 요청에서 본문과 검색 정보를 복구한다', async () => {
    db.read.mockResolvedValue(timeout);
    expect(await generateMetadata(props)).toEqual({
      title: '책 이야기 | page0127.',
    });
    await expect(StoryPage(props)).rejects.toThrow('[db-timeout]');
    const html = renderToStaticMarkup(
      <StoryError error={new Error('hidden-detail')} />
    );
    expect(html).toContain('다시 불러오기');
    expect(html).not.toContain('hidden-detail');

    db.read.mockResolvedValue(published);
    expect(renderToStaticMarkup(await StoryPage(props))).toContain(
      '<article>공개 본문</article>'
    );
    expect(await generateMetadata(props)).toMatchObject({
      title: '공개 글 | page0127.',
      alternates: { canonical: '/blog/sample' },
      openGraph: { type: 'article' },
    });
  });

  it('메타데이터에서 다른 오류를 삼키지 않는다', async () => {
    db.read.mockRejectedValue(new Error('unexpected'));
    await expect(generateMetadata(props)).rejects.toThrow('unexpected');
  });
});
