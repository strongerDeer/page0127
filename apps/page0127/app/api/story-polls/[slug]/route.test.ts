import { NextRequest } from 'next/server';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  publication: vi.fn(),
  filter: vi.fn(),
  upsert: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: mocks.rpc,
    from: (table: string) =>
      table === 'stories'
        ? {
            select: () => ({
              eq: mocks.filter,
              maybeSingle: mocks.publication,
            }),
          }
        : { upsert: mocks.upsert },
  }),
}));

import { BRAHMS_POLL } from '@/features/story-poll/model';

import { GET, POST } from './route';

const context = (slug: string) => ({ params: Promise.resolve({ slug }) });
const getMosun = (request: NextRequest) => GET(request, context('mosun'));
const postMosun = (request: NextRequest) => POST(request, context('mosun'));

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
  mocks.filter.mockReturnThis();
  mocks.publication.mockResolvedValue({
    data: { poll: BRAHMS_POLL },
    error: null,
  });
  mocks.upsert.mockReturnValue({
    select: () => ({ maybeSingle: mocks.maybeSingle }),
  });
  mocks.maybeSingle.mockResolvedValue({
    data: { choice: 'saved' },
    error: null,
  });
});

describe('『모순』 투표 API', () => {
  it('비회원에게 전용 쿠키를 발급하고 투표 전에는 결과를 공개하지 않는다', async () => {
    const response = await getMosun(new NextRequest(endpoint));
    expect(await response.json()).toEqual({ choice: null });
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Set-Cookie')).toContain('HttpOnly');
    expect(response.headers.get('Set-Cookie')).toContain(
      'Path=/api/story-polls/mosun'
    );
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('쿠키가 없거나 기타 답변이 비어 있으면 저장하지 않는다', async () => {
    expect(
      (await postMosun(vote({ choice: 'nayounggyu' }, false))).status
    ).toBe(409);
    expect(
      (await postMosun(vote({ choice: 'other', otherAnswer: '  ' }))).status
    ).toBe(400);
    expect((await postMosun(vote({ choice: 'unknown' }))).status).toBe(400);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('기타 문장은 공개 응답에서 제외하고 먼저 저장된 선택을 유지한다', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    mocks.rpc.mockResolvedValue({
      error: null,
      data: { choice: 'kimjangwoo', counts: null },
    });
    const response = await postMosun(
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
      recorded: false,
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

    const response = await postMosun(vote({ choice: 'kimjangwoo' }));
    expect(await response.json()).toEqual({
      choice: 'kimjangwoo',
      shares: { nayounggyu: 0, kimjangwoo: 100, other: 0 },
      recorded: true,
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
    const response = await getMosun(
      new NextRequest(endpoint, { headers: { cookie } })
    );
    expect(await response.json()).toEqual({
      choice: 'other',
      shares: { nayounggyu: 34, kimjangwoo: 33, other: 33 },
    });
  });
});

describe('새 책 이야기 투표', () => {
  const endpoint = (slug: string) =>
    `https://page0127.com/api/story-polls/${slug}`;
  const voteFor = (slug: string, choice: string) =>
    POST(
      new NextRequest(endpoint(slug), {
        method: 'POST',
        body: JSON.stringify({ choice }),
        headers: {
          'Content-Type': 'application/json',
          cookie: cookie.replace('mosun_', `${slug}_`),
        },
      }),
      context(slug)
    );

  it('새 글은 등록된 선택지만 받고 마감 후에는 기존 표를 읽을 수 있다', async () => {
    const config = {
      ...BRAHMS_POLL,
      choices: [
        { id: 'one', label: '첫째' },
        { id: 'two', label: '둘째' },
      ],
    };
    mocks.publication.mockResolvedValue({
      data: { poll: config },
      error: null,
    });
    expect((await voteFor('new-story', 'simon')).status).toBe(400);
    mocks.rpc.mockResolvedValue({
      data: { choice: 'two', counts: { two: 1 } },
      error: null,
    });
    expect(await (await voteFor('new-story', 'two')).json()).toMatchObject({
      choice: 'two',
      shares: { one: 0, two: 100 },
    });
    mocks.publication.mockResolvedValue({
      data: { poll: { ...config, closed: true } },
      error: null,
    });
    expect((await voteFor('new-story', 'one')).status).toBe(409);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    const previous = await GET(
      new NextRequest(endpoint('new-story'), {
        headers: { cookie: cookie.replace('mosun_', 'new-story_') },
      }),
      context('new-story')
    );
    expect(await previous.json()).toMatchObject({
      choice: 'two',
      shares: { one: 0, two: 100 },
    });
  });

  it('지원하지 않는 글에는 투표나 투표 쿠키를 만들지 않는다', async () => {
    mocks.publication.mockResolvedValueOnce({
      data: { poll: null },
      error: null,
    });
    const response = await GET(
      new NextRequest(endpoint('unknown')),
      context('unknown')
    );
    expect(response.status).toBe(404);
    expect(response.headers.get('Set-Cookie')).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('크리스마스 캐럴은 해당 글에서만 쓰는 투표 쿠키를 발급한다', async () => {
    const response = await GET(
      new NextRequest(endpoint('christmas-carol')),
      context('christmas-carol')
    );
    expect(await response.json()).toEqual({ choice: null });
    expect(response.headers.get('Set-Cookie')).toContain(
      'christmas-carol_poll_voter='
    );
    expect(response.headers.get('Set-Cookie')).toContain(
      'Path=/api/story-polls/christmas-carol'
    );
  });

  it('해당 책의 선택지만 저장하고 첫 투표부터 0% 선택지까지 보여준다', async () => {
    const wrongPoll = await voteFor('honmono', 'past');
    expect(wrongPoll.status).toBe(400);
    expect(mocks.upsert).not.toHaveBeenCalled();

    mocks.rpc.mockResolvedValue({
      data: { choice: 'present', counts: { present: 1 } },
      error: null,
    });
    const response = await voteFor('christmas-carol', 'present');
    expect(mocks.upsert).toHaveBeenCalledWith(
      {
        story_slug: 'christmas-carol',
        voter_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
        choice: 'present',
      },
      { onConflict: 'story_slug,voter_hash', ignoreDuplicates: true }
    );
    expect(mocks.rpc).toHaveBeenCalledWith('read_story_poll', {
      p_story_slug: 'christmas-carol',
      p_voter_hash: expect.any(String),
    });
    expect(await response.json()).toEqual({
      choice: 'present',
      shares: { past: 0, present: 100, future: 0 },
      recorded: true,
    });
  });

  it('혼모노는 일곱 편을 모두 집계하고 전체 비율의 합이 100이다', async () => {
    mocks.rpc.mockResolvedValue({
      data: { choice: 'metal', counts: { 'guilty-club': 2, metal: 1 } },
      error: null,
    });
    const response = await voteFor('honmono', 'metal');
    expect(await response.json()).toEqual({
      choice: 'metal',
      recorded: true,
      shares: {
        'guilty-club': 67,
        smooth: 0,
        honmono: 0,
        'gui-house': 0,
        'friendly-feelings': 0,
        pregnancy: 0,
        metal: 33,
      },
    });
  });

  it.each([
    [null, 404],
    [{ message: 'query failed' }, 503],
  ] as const)(
    '브람스 비공개 또는 조회 실패 시 쿠키 발급과 저장을 막는다 (%s)',
    async (error, status) => {
      mocks.publication.mockResolvedValue({ data: null, error });
      const result = await GET(
        new NextRequest(endpoint('brahms')),
        context('brahms')
      );
      expect(result.status).toBe(status);
      expect(result.headers.get('Set-Cookie')).toBeNull();
      expect((await voteFor('brahms', 'simon')).status).toBe(status);
      expect(mocks.filter).toHaveBeenCalledWith('slug', 'brahms');
      expect(mocks.filter).toHaveBeenCalledWith('is_published', true);
      expect(mocks.upsert).not.toHaveBeenCalled();
      expect(mocks.rpc).not.toHaveBeenCalled();
    }
  );

  it('공개된 브람스 글은 투표 전 결과를 숨기고 동일 쿠키 재투표에서 원래 선택을 돌려준다', async () => {
    const result = await GET(
      new NextRequest(endpoint('brahms')),
      context('brahms')
    );
    expect(await result.json()).toEqual({ choice: null });
    expect(result.headers.get('Set-Cookie')).toContain(
      'Path=/api/story-polls/brahms'
    );
    expect((await voteFor('brahms', 'past')).status).toBe(400);
    expect(mocks.upsert).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValueOnce({
      data: { choice: 'simon', counts: { simon: 1 } },
      error: null,
    });
    expect(await (await voteFor('brahms', 'simon')).json()).toEqual({
      choice: 'simon',
      shares: { simon: 100, roger: 0 },
      recorded: true,
    });
    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mocks.rpc.mockResolvedValueOnce({
      data: { choice: 'simon', counts: { simon: 1, roger: 1 } },
      error: null,
    });
    expect(await (await voteFor('brahms', 'roger')).json()).toEqual({
      choice: 'simon',
      shares: { simon: 50, roger: 50 },
      recorded: false,
    });
    expect(mocks.rpc).toHaveBeenCalledWith('read_story_poll', {
      p_story_slug: 'brahms',
      p_voter_hash: expect.any(String),
    });
  });
});
