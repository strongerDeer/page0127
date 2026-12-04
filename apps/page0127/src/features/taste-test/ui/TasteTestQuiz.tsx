'use client';

import { useState } from 'react';

import Image from 'next/image';
import { useRouter } from 'next/navigation';

import { cn, CoverImage } from '@repo/ui';
import { ArrowLeft } from 'lucide-react';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { scoreTasteTest, TASTE_QUESTIONS } from '@/entities/taste-test';

import { saveTasteTestResultAction } from '../api/saveTasteTestResultAction';
import { encodeAnswers } from '../lib/answerParam';

import type { TasteCover } from '../api/getTasteTestCovers';

/** 문항 그림 — 순서대로 q01~q12 */
const questionImage = (step: number) =>
  `/images/taste-test/q${String(step + 1).padStart(2, '0')}.webp`;

const KIND_LABEL = {
  book: '책으로 답하기',
  text: '나라면?',
  tag: '나의 꼬리표',
} as const;

type TasteTestQuizProps = {
  /** 책 문항 표지(책 제목 → 주소). 없는 책은 색 카드 */
  covers: Record<string, TasteCover>;
  /** 들어온 문(?from=, sanitizeEntry 를 거친 값) — GA location */
  entry: string;
};

/**
 * 독서 성향 테스트 12문항 — 한 화면에 한 문항, 고르면 바로 다음으로.
 *
 * - 답은 이 컴포넌트 state 에 있다가, 다 풀면 결과 주소(?a=)로 넘긴다.
 *   로그인 사용자면 넘기기 전에 기록 한 줄을 남긴다(HJ 12/3, saveTasteTestResultAction)
 * - 책 문항은 실제 표지 8권(성향마다 2권). 고른 책은 읽은 책이 아니라서 책장처럼 꽂아 보여 주지 않는다(HJ 12/3)
 * - "이전 질문"은 답을 지우지 않고 그 문항으로만 돌아간다 — 다시 고르면 덮어쓴다
 */
export const TasteTestQuiz = ({ entry, covers }: TasteTestQuizProps) => {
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
    const param = encodeAnswers(next);
    // 로그인 사용자면 기록 한 줄(비로그인은 액션이 조용히 건너뛴다). 저장이 실패해도 결과는 보여 준다
    void saveTasteTestResultAction(param, entry)
      .catch(() => undefined)
      .finally(() => router.push(`/taste-test/${score.slug}?a=${param}`));
  };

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
      {/* 문항 그림(HJ 12/3, public/images/taste-test/q01~q12 256px WebP) — 다음 문항 그림은 미리 받아 둔다 */}
      <Image
        key={step}
        src={questionImage(step)}
        alt=''
        aria-hidden
        width={112}
        height={112}
        unoptimized
        priority={step === 0}
        className='mx-auto mt-4 size-20 object-contain sm:size-28'
      />
      {step < total - 1 && (
        <link rel='prefetch' as='image' href={questionImage(step + 1)} />
      )}
      <p className='mt-3 text-xs font-semibold text-primary'>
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

      {question.kind === 'book' && (
        <p className='mt-1.5 text-sm break-keep text-text-subtle'>
          읽지 않은 책이어도 괜찮아요. 제목만 보고 끌리는 걸 골라 주세요.
        </p>
      )}

      {question.kind === 'book' ? (
        <div className='mt-5 grid grid-cols-4 gap-x-2.5 gap-y-4 sm:gap-x-4 sm:gap-y-6'>
          {question.options.map((o, i) => {
            const on = answers[step] === i;
            const cover = covers[o.title];
            // 표지를 못 불러오면 계열 색 카드에 제목을 쓴다
            const colorCard = (
              <span
                className='flex aspect-2/3 w-full items-start rounded-md p-1.5 text-left text-[11px] leading-snug font-bold break-keep text-white sm:p-2.5 sm:text-sm'
                style={{ backgroundColor: o.color }}
              >
                {o.title}
              </span>
            );
            return (
              <button
                key={o.title}
                type='button'
                onClick={() => pick(i)}
                aria-pressed={on}
                className='group flex flex-col items-stretch text-left focus-visible:outline-none'
              >
                <span
                  className={cn(
                    'block rounded-md transition motion-reduce:transition-none group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary',
                    on
                      ? '-translate-y-1 shadow-lg ring-3 ring-primary'
                      : 'shadow-md ring-1 ring-text-strong/10 group-hover:-translate-y-1'
                  )}
                >
                  {cover?.src ? (
                    <CoverImage
                      src={cover.src}
                      fallbackSrc={cover.fallbackSrc}
                      alt=''
                      width={120}
                      height={180}
                      fallback={colorCard}
                      className='aspect-2/3 h-auto w-full rounded-md object-cover'
                    />
                  ) : (
                    colorCard
                  )}
                </span>
                <span className='mt-2 line-clamp-2 text-xs leading-snug font-semibold break-keep text-text-strong sm:text-sm'>
                  {o.title}
                </span>
                <span className='mt-0.5 truncate text-[11px] text-text-subtle sm:text-xs'>
                  {o.author}
                </span>
              </button>
            );
          })}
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

      {step > 0 && (
        <button
          type='button'
          onClick={() => setStep(step - 1)}
          className='mt-6 inline-flex items-center gap-1 text-sm text-text-subtle hover:text-text-strong'
        >
          <ArrowLeft aria-hidden className='size-4' />
          이전 질문
        </button>
      )}
    </section>
  );
};
