import { type NextRequest, NextResponse } from 'next/server';

import { createHash, randomUUID } from 'node:crypto';

import { createAdminClient } from '@/shared/config/supabase/admin';

import { parseStoryPoll } from '@/entities/story/model/poll';

import {
  getStoryPoll,
  OTHER_ANSWER_LIMIT,
  type PollBallot,
  type PollResponse,
  type PollShares,
  type StoryPollDefinition,
  storyPollPath,
} from '@/features/story-poll/model';

const COOKIE_AGE_SECONDS = 60 * 60 * 24 * 365;
const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

type Admin = ReturnType<typeof createAdminClient>;
type VoteInput = { choice: string; otherAnswer: string | null };
type RouteContext = { params: Promise<{ slug: string }> };

function cookieName(slug: string) {
  return `${slug}_poll_voter`;
}

function reply(body: PollResponse | { error: string }, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

function voterHash(request: NextRequest, slug: string) {
  const id = request.cookies.get(cookieName(slug))?.value;
  return id && UUID_V4.test(id)
    ? createHash('sha256').update(id).digest('hex')
    : null;
}

function parseVote(poll: StoryPollDefinition, data: unknown): VoteInput | null {
  if (typeof data !== 'object' || data === null || !('choice' in data)) {
    return null;
  }
  const option = poll.choices.find(({ id }) => id === data.choice);
  if (!option) return null;
  const choice = option.id;
  if (!option.writeIn) return { choice, otherAnswer: null };

  const answer = 'otherAnswer' in data ? data.otherAnswer : null;
  if (
    typeof answer !== 'string' ||
    !answer.trim() ||
    answer.length > OTHER_ANSWER_LIMIT
  ) {
    return null;
  }
  return { choice, otherAnswer: answer };
}

function toPercentages(
  poll: StoryPollDefinition,
  counts: PollShares
): PollShares | null {
  const choices = poll.choices.map(({ id }) => ({
    id,
    count: counts[id] ?? 0,
  }));
  const total = choices.reduce((sum, { count }) => sum + count, 0);
  if (total === 0) return null;

  // 소수점이 큰 순서부터 남은 퍼센트를 배분해 합계가 항상 100%가 된다.
  const portions = choices
    .map(({ id, count }) => ({
      id,
      whole: Math.floor((count * 100) / total),
      remainder: (count * 100) % total,
    }))
    .sort((a, b) => b.remainder - a.remainder);
  const remaining = 100 - portions.reduce((sum, { whole }) => sum + whole, 0);
  return Object.fromEntries(
    portions.map(({ id, whole }, index) => [
      id,
      whole + Number(index < remaining),
    ])
  );
}

async function readBallot(
  admin: Admin,
  poll: StoryPollDefinition,
  hash: string
): Promise<PollBallot> {
  const { data, error } =
    poll.slug === 'mosun'
      ? await admin.rpc('read_mosun_poll', { p_voter_hash: hash })
      : await admin.rpc('read_story_poll', {
          p_story_slug: poll.slug,
          p_voter_hash: hash,
        });
  if (error) throw error;
  const ballot = data as { choice: string; counts: PollShares | null } | null;
  if (!ballot) return { choice: null };
  return {
    choice: ballot.choice,
    shares: ballot.counts ? toPercentages(poll, ballot.counts) : null,
  };
}

async function resolvePoll(slug: string) {
  const legacy = getStoryPoll(slug);
  if (legacy) return legacy;
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  try {
    const { data, error } = await createAdminClient()
      .from('stories')
      .select('poll')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    if (error) throw error;
    return getStoryPoll(slug, parseStoryPoll(data?.poll)) ?? null;
  } catch {
    return reply({ error: '투표 상태를 불러오지 못했어요.' }, 503);
  }
}

export async function GET(request: NextRequest, { params }: RouteContext) {
  const { slug } = await params;
  const poll = await resolvePoll(slug);
  if (poll instanceof NextResponse) return poll;
  if (!poll) return reply({ error: '이 글에는 투표가 없어요.' }, 404);
  const hash = voterHash(request, slug);
  if (!hash) {
    if (poll.closed) return reply({ choice: null });
    const response = reply({ choice: null });
    response.cookies.set(cookieName(slug), randomUUID(), {
      path: storyPollPath(slug),
      httpOnly: true,
      sameSite: 'lax',
      secure: request.nextUrl.protocol === 'https:',
      maxAge: COOKIE_AGE_SECONDS,
    });
    return response;
  }

  try {
    return reply(await readBallot(createAdminClient(), poll, hash));
  } catch (error) {
    console.error('책 이야기 투표 조회 실패:', slug, error);
    return reply({ error: '투표 상태를 불러오지 못했어요.' }, 503);
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const { slug } = await params;
  const poll = await resolvePoll(slug);
  if (poll instanceof NextResponse) return poll;
  if (!poll) return reply({ error: '이 글에는 투표가 없어요.' }, 404);
  if (poll.closed) return reply({ error: '마감된 투표입니다.' }, 409);

  if (
    request.headers.get('content-type')?.split(';')[0]?.trim() !==
    'application/json'
  ) {
    return reply({ error: '투표 요청을 확인해주세요.' }, 415);
  }
  const hash = voterHash(request, slug);
  if (!hash) {
    return reply(
      { error: '다시 투표하려면 쿠키를 허용하고 페이지를 새로고침해주세요.' },
      409
    );
  }
  const vote = parseVote(poll, await request.json().catch(() => null));
  if (!vote) return reply({ error: '선택과 답변을 확인해주세요.' }, 400);

  try {
    const admin = createAdminClient();
    const ballotRow = { voter_hash: hash, choice: vote.choice };
    // 공개 중인 『모순』 투표는 기존 쿠키와 저장된 표를 그대로 사용한다.
    const { data: inserted, error } =
      slug === 'mosun'
        ? await admin
            .from('mosun_poll_votes')
            .upsert(
              { ...ballotRow, other_answer: vote.otherAnswer },
              { onConflict: 'voter_hash', ignoreDuplicates: true }
            )
            .select('choice')
            .maybeSingle()
        : await admin
            .from('story_poll_votes')
            .upsert(
              { ...ballotRow, story_slug: slug },
              { onConflict: 'story_slug,voter_hash', ignoreDuplicates: true }
            )
            .select('choice')
            .maybeSingle();
    if (error) throw error;

    const ballot = await readBallot(admin, poll, hash);
    if (!ballot.choice)
      return reply({ error: '투표 결과를 확인하지 못했어요.' }, 503);
    return reply({ ...ballot, recorded: Boolean(inserted) });
  } catch (error) {
    console.error('책 이야기 투표 저장 실패:', slug, error);
    return reply({ error: '투표 중 문제가 생겼어요. 다시 시도해주세요.' }, 503);
  }
}
