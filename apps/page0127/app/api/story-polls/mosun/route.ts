import { type NextRequest, NextResponse } from 'next/server';

import { createHash, randomUUID } from 'node:crypto';

import { createAdminClient } from '@/shared/config/supabase/admin';

import {
  MOSUN_CHOICES,
  MOSUN_VOTE_PATH,
  type MosunBallot,
  type MosunChoice,
  type MosunShares,
  OTHER_ANSWER_LIMIT,
} from '@/features/mosun-poll/model';

const COOKIE_NAME = 'mosun_poll_voter';
const COOKIE_AGE_SECONDS = 60 * 60 * 24 * 365;
const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

type Admin = ReturnType<typeof createAdminClient>;
type VoteInput = { choice: MosunChoice; otherAnswer: string | null };

function reply(body: MosunBallot | { error: string }, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

function voterHash(request: NextRequest) {
  const id = request.cookies.get(COOKIE_NAME)?.value;
  return id && UUID_V4.test(id)
    ? createHash('sha256').update(id).digest('hex')
    : null;
}

function parseVote(data: unknown): VoteInput | null {
  if (typeof data !== 'object' || data === null || !('choice' in data)) {
    return null;
  }
  const choice = MOSUN_CHOICES.find(({ id }) => id === data.choice)?.id;
  if (!choice) return null;
  if (choice !== 'other') return { choice, otherAnswer: null };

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

function toPercentages(counts: MosunShares): MosunShares {
  const total = MOSUN_CHOICES.reduce((sum, { id }) => sum + counts[id], 0);
  // 소수점이 큰 순서부터 남은 퍼센트를 배분해 합계가 항상 100%가 된다.
  const portions = MOSUN_CHOICES.map(({ id }) => ({
    id,
    whole: Math.floor((counts[id] * 100) / total),
    remainder: (counts[id] * 100) % total,
  })).sort((a, b) => b.remainder - a.remainder);
  const remaining = 100 - portions.reduce((sum, { whole }) => sum + whole, 0);
  const percentages: MosunShares = { nayounggyu: 0, kimjangwoo: 0, other: 0 };
  portions.forEach(({ id, whole }, index) => {
    percentages[id] = whole + Number(index < remaining);
  });
  return percentages;
}

async function readBallot(admin: Admin, hash: string): Promise<MosunBallot> {
  const { data, error } = await admin.rpc('read_mosun_poll', {
    p_voter_hash: hash,
  });
  if (error) throw error;
  const ballot = data as {
    choice: MosunChoice;
    counts: MosunShares | null;
  } | null;
  if (!ballot) return { choice: null };
  return {
    choice: ballot.choice,
    shares: ballot.counts ? toPercentages(ballot.counts) : null,
  };
}

export async function GET(request: NextRequest) {
  const hash = voterHash(request);
  if (!hash) {
    const response = reply({ choice: null });
    response.cookies.set(COOKIE_NAME, randomUUID(), {
      path: MOSUN_VOTE_PATH,
      httpOnly: true,
      sameSite: 'lax',
      secure: request.nextUrl.protocol === 'https:',
      maxAge: COOKIE_AGE_SECONDS,
    });
    return response;
  }

  try {
    return reply(await readBallot(createAdminClient(), hash));
  } catch (error) {
    console.error('모순 투표 조회 실패:', error);
    return reply({ error: '투표 상태를 불러오지 못했어요.' }, 503);
  }
}

export async function POST(request: NextRequest) {
  if (
    request.headers.get('content-type')?.split(';')[0]?.trim() !==
    'application/json'
  ) {
    return reply({ error: '투표 요청을 확인해주세요.' }, 415);
  }
  const hash = voterHash(request);
  if (!hash) {
    return reply(
      { error: '다시 투표하려면 쿠키를 허용하고 페이지를 새로고침해주세요.' },
      409
    );
  }
  const vote = parseVote(await request.json().catch(() => null));
  if (!vote) return reply({ error: '선택과 답변을 확인해주세요.' }, 400);

  try {
    const admin = createAdminClient();
    const { error } = await admin.from('mosun_poll_votes').upsert(
      {
        voter_hash: hash,
        choice: vote.choice,
        other_answer: vote.otherAnswer,
      },
      { onConflict: 'voter_hash', ignoreDuplicates: true }
    );
    if (error) throw error;

    const ballot = await readBallot(admin, hash);
    if (!ballot.choice)
      return reply({ error: '투표 결과를 확인하지 못했어요.' }, 503);
    return reply(ballot);
  } catch (error) {
    console.error('모순 투표 저장 실패:', error);
    return reply({ error: '투표 중 문제가 생겼어요. 다시 시도해주세요.' }, 503);
  }
}
