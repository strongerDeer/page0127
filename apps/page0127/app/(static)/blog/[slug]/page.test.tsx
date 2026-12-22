import { renderToStaticMarkup } from 'react-dom/server';

import { PHASE_PRODUCTION_BUILD } from 'next/constants';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import StoryError from './error';
import StoryPage, { generateMetadata, generateStaticParams } from './page';

const db = vi.hoisted(() => ({ eq: vi.fn(), read: vi.fn(), list: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ unstable_cache: (read: unknown) => read }));
vi.mock('@/shared/config/supabase/anon', () => ({
  createAnonClient: () => ({
    from: () => ({
      select: () => ({
        eq: db.eq,
        maybeSingle: db.read,
        order() {
          return this;
        },
        limit: db.list,
      }),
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
  vi.restoreAllMocks();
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

describe('빌드할 공개 글 선택', () => {
  const list = (...slugs: string[]) =>
    db.list.mockResolvedValue({
      data: slugs.map((slug) => ({ ...published.data, slug })),
      error: null,
    });

  beforeEach(() => {
    vi.stubEnv('NEXT_PHASE', PHASE_PRODUCTION_BUILD);
  });

  it('시간 초과와 발행 취소는 건너뛰고 정상 글 순서를 지킨다', async () => {
    list('first', 'late', 'withdrawn', 'last');
    db.read
      .mockResolvedValueOnce(published)
      .mockResolvedValueOnce(timeout)
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce(published);
    expect(await generateStaticParams()).toEqual([
      { slug: 'first' },
      { slug: 'last' },
    ]);
    expect(db.read).toHaveBeenCalledTimes(4);
  });

  it('전부 시간 초과여도 빈 목록으로 첫 방문 생성을 허용한다', async () => {
    list('late');
    db.read.mockResolvedValue(timeout);
    expect(await generateStaticParams()).toEqual([]);
  });

  it('시간 초과 외의 오류는 빌드에 전달한다', async () => {
    list('broken');
    db.read.mockResolvedValue({
      data: null,
      error: { message: 'schema mismatch' },
    });
    await expect(generateStaticParams()).rejects.toThrow('schema mismatch');
  });

  it('개발 서버에서는 모든 본문을 미리 조회하지 않는다', async () => {
    vi.stubEnv('NEXT_PHASE', 'phase-development-server');
    list('one');
    expect(await generateStaticParams()).toEqual([{ slug: 'one' }]);
    expect(db.read).not.toHaveBeenCalled();
  });

  it('장애가 길어지면 진행 중인 조회만 마치고 나머지는 첫 방문으로 넘긴다', async () => {
    list('a', 'b', 'c', 'd', 'e', 'f');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    db.read.mockImplementation(async () => {
      await Promise.resolve();
      now = 31_000;
      return published;
    });
    expect(await generateStaticParams()).toHaveLength(4);
    expect(db.read).toHaveBeenCalledTimes(4);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('미조회 2편'));
  });

  it('병렬 읽기 수를 제한하고 끝난 자리에서 다음 글을 준비한다', async () => {
    list('a', 'b', 'c', 'd', 'e', 'f');
    let active = 0;
    let peak = 0;
    db.read.mockImplementation(async () => {
      peak = Math.max(peak, ++active);
      await Promise.resolve();
      active--;
      return published;
    });
    expect(await generateStaticParams()).toHaveLength(6);
    expect(peak).toBe(4);
  });
});
