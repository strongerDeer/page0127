'use client';

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import { cn } from '@repo/ui';
import { ArrowLeft } from 'lucide-react';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { scoreTasteTest, TASTE_QUESTIONS } from '@/entities/taste-test';

import { encodeAnswers } from '../lib/answerParam';

const KIND_LABEL = {
  book: '책으로 답하기',
  text: '나라면?',
  tag: '나의 꼬리표',
} as const;

type TasteTestQuizProps = {
  /** 들어온 문(?from=, sanitizeEntry 를 거친 값) — GA location */
  entry: string;
};

/**
 * 독서 성향 테스트 12문항 — 한 화면에 한 문항, 고르면 바로 다음으로.
 *
 * - 답은 이 컴포넌트 state 에만 있다(DB·저장소 없음). 다 풀면 결과 주소(?a=)로 넘긴다
 * - 책 문항에서 고른 책은 아래 "작은 책장"에 색 막대로 꽂혀 진행감을 준다
 * - "이전 질문"은 답을 지우지 않고 그 문항으로만 돌아간다 — 다시 고르면 덮어쓴다
 */
export const TasteTestQuiz = ({ entry }: TasteTestQuizProps) => {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    TASTE_QUESTIONS.map(() => null)
  );
  const [finishing, setFinishing] = useState(false);

  const question = TASTE_QUESTIONS[step];
  const total = TASTE_QUESTIONS.length;

  const pick = (index: number) => {
    if (finishing) return;
    const next = answers.map((a, i) => (i === step ? index : a));
    setAnswers(next);
    if (answers.every((a) => a === null)) {
      trackEvent('taste_test_start', { location: entry });
    }
    if (step < total - 1) {
      setStep(step + 1);
      return;
    }
    const score = scoreTasteTest(next);
    if (!score) return;
    setFinishing(true);
    trackEvent('taste_test_complete', { type: score.slug, location: entry });
    router.push(`/taste-test/${score.slug}?a=${encodeAnswers(next)}`);
  };

  // 지금 문항 앞까지 고른 책만 꽂는다 — 뒤로 갔을 때 앞으로의 답이 책장에 남아 있으면 헷갈린다
  const shelf = TASTE_QUESTIONS.slice(0, step).flatMap((q, i) => {
    const a = answers[i];
    if (q.kind !== 'book' || a == null) return [];
    return [{ key: i, color: q.options[a].color }];
  });

  return (
    <section
      aria-labelledby='taste-q'
      className='rounded-3xl border border-line-soft bg-card p-5 shadow-sm sm:p-7'
    >
      <div className='flex gap-1' aria-hidden>
        {TASTE_QUESTIONS.map((_, i) => (
          <span
            key={i}
            className={cn(
              'h-1 flex-1 rounded-full',
              i <= step ? 'bg-primary' : 'bg-line-soft'
            )}
          />
        ))}
      </div>
      <p className='mt-4 text-xs font-semibold text-primary'>
        <span className='sr-only'>질문 </span>
        {step + 1} / {total} · {KIND_LABEL[question.kind]}
      </p>
      <h2
        id='taste-q'
        className='heading-2 mt-1 break-keep text-text-strong'
        aria-live='polite'
      >
        {question.q}
      </h2>

      {question.kind === 'book' ? (
        <div className='mt-5 grid grid-cols-2 gap-3'>
          {question.options.map((o, i) => (
            <button
              key={o.title}
              type='button'
              onClick={() => pick(i)}
              aria-pressed={answers[step] === i}
              className={cn(
                'flex h-32 flex-col sm:h-40 justify-between rounded-lg p-3 text-left text-white shadow-[inset_6px_0_0_rgba(0,0,0,0.12)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                answers[step] === i && 'ring-4 ring-primary/40'
              )}
              style={{ backgroundColor: o.color }}
            >
              <span className='break-keep text-[0.95rem] font-bold leading-snug'>
                {o.title}
              </span>
              {o.author && (
                <span className='text-xs text-white/80'>{o.author}</span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className='mt-5 grid gap-2.5'>
          {question.options.map((o, i) => (
            <button
              key={o.label}
              type='button'
              onClick={() => pick(i)}
              aria-pressed={answers[step] === i}
              className={cn(
                'rounded-xl border px-4 py-3.5 text-left text-[0.95rem] font-medium break-keep text-text-strong transition-colors hover:border-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                answers[step] === i
                  ? 'border-primary bg-accent'
                  : 'border-line bg-card'
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      {/* 작은 책장 — 책 문항에서 고른 책이 색 막대로 꽂힌다 */}
      <div
        aria-label={`고른 책 ${shelf.length}권`}
        className='mt-6 flex h-14 items-end gap-1 border-b-4 border-line px-1'
      >
        {shelf.map((b, i) => (
          <span
            key={b.key}
            className='w-3 rounded-t-sm'
            style={{ backgroundColor: b.color, height: 30 + ((i * 7) % 18) }}
          />
        ))}
        <small className='mb-1 ml-2 text-xs text-text-subtle'>
          {shelf.length ? `고른 책 ${shelf.length}권` : '고른 책이 여기 꽂혀요'}
        </small>
      </div>

      {step > 0 && (
        <button
          type='button'
          onClick={() => setStep(step - 1)}
          className='mt-4 inline-flex items-center gap-1 text-sm text-text-subtle hover:text-text-strong'
        >
          <ArrowLeft aria-hidden className='size-4' />
          이전 질문
        </button>
      )}
    </section>
  );
};
