import { NextResponse } from 'next/server';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { createClient } from '@/shared/config/supabase/server';
import { getAdminUser } from '@/shared/lib/admin/assertAdmin';
import { estimateJsonProgress } from '@/shared/lib/ai/analysisEvents';
import { streamAnalysis } from '@/shared/lib/ai/analysisStream';
import {
  AiIncompleteError,
  calculateAiCostCents,
  streamClaudeJson,
} from '@/shared/lib/ai/claude';
import {
  AUTOBIOGRAPHY_PROGRESS,
  AUTOBIOGRAPHY_SYSTEM,
  createAutobiographyPrompt,
  createAutobiographySchema,
} from '@/shared/lib/ai/prompts/autobiography';
import {
  BUDGET_EXCEEDED_ERROR,
  isUnbilledAiFailure,
  refundUsage,
  reserveUsage,
  USAGE_LIMIT_EXCEEDED_ERROR,
} from '@/shared/lib/aiUsage';
import { notifyBudgetIfCrossed } from '@/shared/lib/kakao-alert/notifyBudget';

import { buildAutobiographyFacts } from '@/entities/autobiography/model/buildFacts';
import { toAutobiographyContent } from '@/entities/autobiography/model/content';
import {
  AUTOBIOGRAPHY_GATE_MESSAGES,
  checkAutobiographyGate,
  currentEditionYear,
} from '@/entities/autobiography/model/gate';

import type { AutobiographyBook } from '@/entities/autobiography/model/types';
import type { NextRequest } from 'next/server';

/**
 * 독서 자서전은 4~5장짜리 글이라 취향 분석(60초)보다 오래 걸린다.
 * Pro 플랜은 함수 상한을 이보다 길게 줄 수 있다. AI 요청 제한 시간은 이보다 조금 짧게 둬서
 * 플랫폼이 함수를 끊기 전에 우리가 먼저 "오류" 줄을 보낸다.
 */
export const maxDuration = 180;
const AI_TIMEOUT_MS = 170_000;
/** 글이 길어 취향 분석(8000)보다 넉넉히 — 비용은 실제로 쓴 토큰만큼만 나간다 */
const AUTOBIOGRAPHY_MAX_TOKENS = 16_000;

const ERROR_MESSAGE = '자서전을 쓰다가 오류가 났어요.';

/** DB 에서 읽는 칸 — AutobiographyBook 과 같다 */
const BOOK_COLUMNS =
  'id, isbn, title, author, category, rating, is_life_book, completed_date, completed_year, one_line_review, cover_image, provider_item_id, created_at';

/**
 * 독서 자서전 만들기
 *
 * POST /api/autobiography/generate
 *
 * 흐름(방법 A):
 * 1. 미리 알 수 있는 실패(로그인·어드민·기록 부족·올해 이미 있음·월 한도)는 스트림 전에 JSON 4xx
 * 2. 코드가 장부(facts)를 센다 → AI 는 그 장부로 글(content)만 쓴다
 * 3. AI 답을 장부와 대조해 검증한 뒤, 장부와 글을 함께 저장한다(service_role)
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요해요.' }, { status: 401 });
  }

  // 처음엔 어드민만(2026-11-29 HJ). 어드민 판정은 Auth 서버에 직접 묻는 쪽(getAdminUser)으로 한다
  const isAdmin = Boolean(await getAdminUser());

  const { data: rows, error: booksError } = await supabase
    .from('books')
    .select(BOOK_COLUMNS)
    .eq('user_id', user.id)
    .eq('status', 'completed');
  if (booksError) {
    console.error('자서전 책 목록 조회 실패:', booksError);
    return NextResponse.json(
      { error: '책 목록을 불러올 수 없어요.' },
      { status: 500 }
    );
  }

  const facts = buildAutobiographyFacts((rows ?? []) as AutobiographyBook[]);
  const gate = checkAutobiographyGate({ isAdmin, facts });
  if (!gate.open || !facts) {
    const message = gate.open
      ? AUTOBIOGRAPHY_GATE_MESSAGES.not_enough_books
      : AUTOBIOGRAPHY_GATE_MESSAGES[gate.reason];
    return NextResponse.json(
      { error: message },
      { status: !gate.open && gate.reason === 'not_admin' ? 403 : 400 }
    );
  }

  // 한 해에 한 권 — 같은 해 다시 만들기는 어드민만 (지금은 어드민만 열려 있어 늘 통과한다.
  // 넓힐 때 이 줄이 그대로 "연 1회" 규칙이 된다)
  const editionYear = currentEditionYear();
  if (!isAdmin) {
    const { count } = await supabase
      .from('reading_autobiographies')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('edition_year', editionYear);
    if ((count ?? 0) > 0) {
      return NextResponse.json(
        {
          error: `${editionYear}년 자서전은 이미 썼어요. 내년에 새 장이 붙어요.`,
        },
        { status: 400 }
      );
    }
  }

  const reservation = await reserveUsage(supabase, 'autobiography');
  if (!reservation.allowed) {
    return NextResponse.json(
      {
        error:
          reservation.reason === 'budget'
            ? BUDGET_EXCEEDED_ERROR
            : USAGE_LIMIT_EXCEEDED_ERROR,
      },
      { status: 429 }
    );
  }
  const reservedUsageId = reservation.usageId;

  return streamAnalysis(async (send) => {
    let aiRequestStarted = false;
    let refundableRejection = false;

    try {
      send({ type: 'stage', stage: 'analyzing' });
      aiRequestStarted = true;

      const {
        data: aiResponse,
        usage,
        model,
      } = await streamClaudeJson<unknown>({
        system: AUTOBIOGRAPHY_SYSTEM,
        prompt: createAutobiographyPrompt(facts),
        schema: createAutobiographySchema(),
        maxTokens: AUTOBIOGRAPHY_MAX_TOKENS,
        timeoutMs: AI_TIMEOUT_MS,
        onText: (snapshot) =>
          send({
            type: 'progress',
            ratio: estimateJsonProgress(
              snapshot,
              AUTOBIOGRAPHY_PROGRESS.milestones,
              {
                key: AUTOBIOGRAPHY_PROGRESS.repeatKey,
                expected: facts.years.length,
                from: AUTOBIOGRAPHY_PROGRESS.from,
                to: AUTOBIOGRAPHY_PROGRESS.to,
              }
            ),
          }),
      });

      send({ type: 'stage', stage: 'saving' });

      // AI 답을 장부와 대조 — 없는 해·남의 해 책·없는 작가는 버린다
      const content = toAutobiographyContent(aiResponse, facts);
      const costInCents = calculateAiCostCents(usage);
      if (!content) {
        console.error(
          '자서전 응답 검증 실패:',
          JSON.stringify(aiResponse).slice(0, 500)
        );
        send({ type: 'error', message: ERROR_MESSAGE });
        return;
      }

      // 결과는 서버만 쓴다(사용자 INSERT 정책 없음 — 마이그레이션 주석)
      const { data: saved, error: saveError } = await createAdminClient()
        .from('reading_autobiographies')
        .insert({
          user_id: user.id,
          edition_year: editionYear,
          facts,
          content,
          books_count: facts.totalCount,
          analysis_model: model,
          cost_in_cents: costInCents,
        })
        .select('id')
        .single();

      if (saveError || !saved) {
        console.error('자서전 저장 실패:', saveError);
        send({ type: 'error', message: '자서전을 저장할 수 없어요.' });
        return;
      }

      send({ type: 'done', analysisId: saved.id });

      try {
        await notifyBudgetIfCrossed(costInCents, request.nextUrl.origin);
      } catch (err: unknown) {
        console.error('AI 예산 알림 발송 실패:', err);
      }
    } catch (error) {
      console.error('자서전 생성 실패:', error);
      refundableRejection = isUnbilledAiFailure(error);
      send({
        type: 'error',
        message:
          error instanceof AiIncompleteError && error.reason === 'max_tokens'
            ? '글이 너무 길어져 마치지 못했어요. 잠시 후 다시 시도해 주세요.'
            : ERROR_MESSAGE,
      });
    } finally {
      // 취향 분석과 같은 환불 규칙: AI 요청 전 실패, 또는 AI 가 과금 없이 반려한 경우만
      if ((!aiRequestStarted || refundableRejection) && reservedUsageId) {
        try {
          await refundUsage(createAdminClient(), reservedUsageId);
        } catch (refundError) {
          console.error('AI 사용량 환불 처리 실패:', refundError);
        }
      }
    }
  }, ERROR_MESSAGE);
}
