import { NextRequest } from 'next/server';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { POST } from './route';

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  read: vi.fn(),
  admin: vi.fn(),
  reserve: vi.fn(),
  embed: vi.fn(),
  explain: vi.fn(),
  refund: vi.fn(),
}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: mocks.user },
    from: mocks.read,
  }),
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: mocks.admin,
}));
vi.mock('@/shared/lib/kakao-alert/notifyBudget', () => ({
  notifyBudgetIfCrossed: vi.fn(),
}));
vi.mock('@/shared/lib/aiUsage', () => ({
  reserveUsage: mocks.reserve,
  refundUsage: mocks.refund,
  isUnbilledAiFailure: () => true,
  BUDGET_EXCEEDED_ERROR: 'budget',
  USAGE_LIMIT_EXCEEDED_ERROR: 'limit',
}));
vi.mock('@/shared/lib/ai/openai', () => ({
  embedQuotes: mocks.embed,
  requestReadingJson: mocks.explain,
}));

const run = (consent = true) =>
  POST(
    new NextRequest('https://example.com/api/quotes/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consent, user_id: 'other', text: 'untrusted' }),
    })
  );
const quotes = [
  { id: 'a', isbn: '1', text: '책 속 문장' },
  { id: 'b', isbn: '2', text: '두 번째 문장' },
];
const filter = vi.fn().mockReturnThis();
const cached = vi.fn();
afterEach(() => {
  vi.useRealTimers();
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-09T00:00:00+09:00'));
  vi.clearAllMocks();
  mocks.user.mockResolvedValue({ data: { user: { id: 'me' } } });
  mocks.read.mockReturnValue({
    select: vi.fn().mockReturnThis(),
    eq: filter,
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    returns: async () => ({ data: quotes }),
  });
  cached.mockResolvedValue({ data: null });
  mocks.admin.mockReturnValue({
    from: () => ({
      select: vi.fn().mockReturnThis(),
      eq: filter,
      maybeSingle: cached,
      in: async () => ({ data: [] }),
    }),
  });
  mocks.reserve.mockResolvedValue({ allowed: true, usageId: 'id' });
});
it('동의하지 않았거나 로그인하지 않았으면 읽기 전 중단한다', async () => {
  expect((await run(false)).status).toBe(400);
  mocks.user.mockResolvedValue({ data: { user: null } });
  expect((await run()).status).toBe(401);
  expect(mocks.read).not.toHaveBeenCalled();
});
it('저장된 연결은 비용과 횟수 차감 없이 돌려준다', async () => {
  cached.mockResolvedValue({
    data: { first_id: 'a', second_id: 'b', reason: '이유' },
  });
  expect((await run()).status).toBe(200);
  expect(filter).toHaveBeenCalledWith('user_id', 'me');
  expect(mocks.reserve).not.toHaveBeenCalled();
  expect(mocks.embed).not.toHaveBeenCalled();
});
it('예산을 초과하면 외부 요청이 없다', async () => {
  mocks.reserve.mockResolvedValue({ allowed: false, reason: 'budget' });
  expect((await run()).status).toBe(429);
  expect(mocks.embed).not.toHaveBeenCalled();
});
it('서버가 읽은 본인 문장만 보내고 과금 전 반려는 환불한다', async () => {
  mocks.embed.mockRejectedValueOnce(new Error('rejected'));
  expect((await run()).status).toBe(503);
  expect(mocks.embed).toHaveBeenCalledWith(
    quotes.map((q) => q.text),
    expect.any(AbortSignal)
  );
  expect(mocks.refund).toHaveBeenCalledWith(expect.anything(), 'id');
  expect(mocks.explain).not.toHaveBeenCalled();
});

it('공지 기간에는 일반 계정이 동의해도 문장을 읽거나 전송하지 않는다', async () => {
  vi.setSystemTime(new Date('2027-01-08T23:59:59+09:00'));
  expect((await run()).status).toBe(403);
  expect(mocks.read).not.toHaveBeenCalled();
  expect(mocks.embed).not.toHaveBeenCalled();
});
