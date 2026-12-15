import { NextRequest } from 'next/server';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), upsert: vi.fn() }));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: mocks.rpc,
    from: () => ({ upsert: mocks.upsert }),
  }),
}));

import { GET, POST } from './route';

const endpoint = 'https://page0127.com/api/story-polls/mosun';
const cookie = 'mosun_poll_voter=2cfa4b38-7062-4c97-8189-a3fdac47847f';

function vote(body: object, withCookie = true) {
  return new NextRequest(endpoint, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: {
      'Content-Type': 'application/json',
      ...(withCookie ? { cookie } : {}),
    },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.upsert.mockResolvedValue({ error: null });
});

describe('『모순』 투표 API', () => {
  it('비회원에게 전용 쿠키를 발급하고 투표 전에는 결과를 공개하지 않는다', async () => {
    const response = await GET(new NextRequest(endpoint));
    expect(await response.json()).toEqual({ choice: null });
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Set-Cookie')).toContain('HttpOnly');
    expect(response.headers.get('Set-Cookie')).toContain(
      'Path=/api/story-polls/mosun'
    );
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('쿠키가 없거나 기타 답변이 비어 있으면 저장하지 않는다', async () => {
    expect((await POST(vote({ choice: 'nayounggyu' }, false))).status).toBe(
      409
    );
    expect(
      (await POST(vote({ choice: 'other', otherAnswer: '  ' }))).status
    ).toBe(400);
    expect((await POST(vote({ choice: 'unknown' }))).status).toBe(400);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('기타 문장은 공개 응답에서 제외하고 먼저 저장된 선택을 유지한다', async () => {
    mocks.rpc.mockResolvedValue({
      error: null,
      data: { choice: 'kimjangwoo', counts: null },
    });
    const response = await POST(
      vote({ choice: 'other', otherAnswer: '둘 다 고르지 않을래요.' })
    );
    expect(mocks.upsert).toHaveBeenCalledWith(
      {
        voter_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
        choice: 'other',
        other_answer: '둘 다 고르지 않을래요.',
      },
      {
        onConflict: 'voter_hash',
        ignoreDuplicates: true,
      }
    );
    expect(await response.json()).toEqual({
      choice: 'kimjangwoo',
      shares: null,
    });
  });

  it('첫 투표 직후에도 선택 비율을 반환한다', async () => {
    mocks.rpc.mockResolvedValue({
      error: null,
      data: {
        choice: 'kimjangwoo',
        counts: { nayounggyu: 0, kimjangwoo: 1, other: 0 },
      },
    });

    const response = await POST(vote({ choice: 'kimjangwoo' }));
    expect(await response.json()).toEqual({
      choice: 'kimjangwoo',
      shares: { nayounggyu: 0, kimjangwoo: 100, other: 0 },
    });
  });

  it('다시 열면 이전 선택과 합이 100인 비율만 돌려준다', async () => {
    mocks.rpc.mockResolvedValue({
      error: null,
      data: {
        choice: 'other',
        counts: { nayounggyu: 4, kimjangwoo: 4, other: 4 },
      },
    });
    const response = await GET(
      new NextRequest(endpoint, { headers: { cookie } })
    );
    expect(await response.json()).toEqual({
      choice: 'other',
      shares: { nayounggyu: 34, kimjangwoo: 33, other: 33 },
    });
  });
});
