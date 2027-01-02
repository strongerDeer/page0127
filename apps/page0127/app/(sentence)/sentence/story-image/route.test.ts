import { beforeEach, expect, it, vi } from 'vitest';

import { GET } from './route';

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  draws: vi.fn(),
  admin: vi.fn(),
  render: vi.fn(),
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: mocks.admin,
}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: () => ({}),
}));
vi.mock('@/shared/lib/auth/getCurrentUser', () => ({
  getCurrentUser: mocks.user,
}));
vi.mock('@/shared/lib/og/render', () => ({
  renderOg: mocks.render,
  PRIVATE_IMAGE_CACHE_CONTROL: 'private, no-store',
}));
vi.mock('@/entities/daily-sentence', () => ({
  getDailySentences: mocks.draws,
  commentFor: () => '',
  resolveSentenceTheme: () => null,
  formatSentenceSource: () => '',
  isDailyScoreTotal: () => true,
}));
const id = '11111111-2222-4333-8444-555555555555';
const date = '2027-01-02';
const request = () =>
  GET(
    new Request(
      `http://localhost/sentence/story-image?id=${id}&d=${date}&score=88&mine=1`
    )
  );
const mine = {
  source: 'mine',
  sentence_id: id,
  draw_date: date,
  text: '검수용 문장',
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue({ id: 'reader' });
  mocks.render.mockReturnValue(new Response('ok'));
});
it('로그인하지 않으면 내 문장 이미지를 조회하지 않는다', async () => {
  mocks.user.mockResolvedValue(null);
  expect((await request()).status).toBe(404);
  expect(mocks.draws).not.toHaveBeenCalled();
  expect(mocks.admin).not.toHaveBeenCalled();
});
it.each(
  [
    [],
    [{ ...mine, sentence_id: 'other' }],
    [{ ...mine, draw_date: '2026-12-01' }],
    [{ ...mine, source: 'daily' }],
  ].map((draws) => ({ draws }))
)('본인 날짜와 문장 번호가 일치해야 한다 %#', async ({ draws }) => {
  mocks.draws.mockResolvedValue(draws);
  expect((await request()).status).toBe(404);
  expect(mocks.render).not.toHaveBeenCalled();
  expect(mocks.admin).not.toHaveBeenCalled();
});
it('본인이 뽑은 내 문장 이미지는 공개 캐시에 남기지 않는다', async () => {
  mocks.draws.mockResolvedValue([mine]);
  expect((await request()).status).toBe(200);
  expect(mocks.draws).toHaveBeenCalledWith({}, 'reader', {
    from: date,
    to: date,
  });
  expect(mocks.render).toHaveBeenCalledWith(
    expect.anything(),
    expect.anything(),
    'private, no-store'
  );
  expect(mocks.admin).not.toHaveBeenCalled();
});
