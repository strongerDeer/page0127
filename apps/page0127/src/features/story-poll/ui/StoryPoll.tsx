'use client';

import {
  type CSSProperties,
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import Image from 'next/image';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';

import {
  OTHER_ANSWER_LIMIT,
  type PollBallot,
  type PollResponse,
  type PollShares,
  type StoryPollDefinition,
  storyPollPath,
} from '../model';

import styles from './StoryPoll.module.css';

const SLICE_COLORS = [
  'var(--chart-1)',
  'var(--chart-6)',
  'var(--chart-5)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-7)',
];

function donutGradient(poll: StoryPollDefinition, shares: PollShares) {
  let start = 0;
  const stops = poll.choices.map(({ id }, index) => {
    const end = start + (shares[id] ?? 0);
    const stop = `${SLICE_COLORS[index]} ${start}% ${end}%`;
    start = end;
    return stop;
  });
  return `conic-gradient(${stops.join(', ')})`;
}

async function requestBallot(
  path: string,
  options?: RequestInit
): Promise<PollResponse> {
  const response = await fetch(path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : '투표 중 문제가 생겼어요. 다시 시도해주세요.'
    );
  }
  return data as PollResponse;
}

export const StoryPoll = ({
  headingLevel,
  poll,
  preview = false,
}: {
  headingLevel: 2 | 3;
  poll: StoryPollDefinition;
  preview?: boolean;
}) => {
  const path = storyPollPath(poll.slug);
  const headingId = `${poll.slug}-poll-heading`;
  const answerId = `${poll.slug}-poll-answer`;
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  const [ballot, setBallot] = useState<PollBallot | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [otherAnswer, setOtherAnswer] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const ballotSection = useRef<HTMLElement>(null);
  const inView = useNearViewport(ballotSection, { rootMargin: '0px' });
  const viewTracked = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const submittedHere = useRef(false);
  const writeIn = poll.choices.find(({ id }) => id === choice)?.writeIn;

  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    requestBallot(path, { signal: controller.signal })
      .then((loaded) => {
        if (!controller.signal.aborted) setBallot(loaded);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('투표 상태를 불러오지 못했어요.');
        }
      });
    return () => controller.abort();
  }, [loadAttempt, path, preview]);

  useEffect(() => {
    if (ballot?.choice && submittedHere.current) resultHeading.current?.focus();
  }, [ballot]);

  const trackPollView = useCallback(() => {
    if (viewTracked.current) return;
    viewTracked.current = true;
    trackEvent('story_poll_view', { story_slug: poll.slug });
  }, [poll.slug]);

  useEffect(() => {
    if (inView && ballot?.choice === null) trackPollView();
  }, [ballot, inView, trackPollView]);

  async function vote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      preview ||
      poll.closed ||
      !choice ||
      pending ||
      !ballot ||
      ballot.choice
    )
      return;
    if (writeIn && !otherAnswer.trim()) return;
    trackPollView();
    setPending(true);
    setError('');
    try {
      const result = await requestBallot(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          choice,
          otherAnswer: writeIn ? otherAnswer : null,
        }),
      });
      if (result.recorded) {
        trackEvent('story_poll_vote', { story_slug: poll.slug });
      }
      submittedHere.current = true;
      setBallot(result);
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message
          ? cause.message
          : '투표 중 문제가 생겼어요. 다시 시도해주세요.'
      );
    } finally {
      setPending(false);
    }
  }

  if (ballot?.choice) {
    const { shares } = ballot;
    const resultsTitle = shares ? '독자들의 선택' : '투표했어요';
    return (
      <section
        className={styles.poll}
        aria-labelledby={headingId}
        data-story-poll={poll.slug}
        data-layout={poll.layout}
        data-state='result'
        data-mosun-poll={poll.slug === 'mosun' ? 'result' : undefined}
      >
        <div className={styles.result}>
          <Heading
            id={headingId}
            className='heading-2'
            ref={resultHeading}
            tabIndex={-1}
          >
            {resultsTitle}
          </Heading>
          <p className={`${styles.question} text-balance`}>{poll.question}</p>
          {shares ? (
            <div className={styles.breakdown}>
              <div
                aria-hidden='true'
                className={styles.donut}
                style={{ background: donutGradient(poll, shares) }}
              >
                <div className={styles.donutCenter}>
                  <span>내 선택</span>
                  <strong>{shares[ballot.choice]}%</strong>
                </div>
              </div>
              <dl className={styles.shares}>
                {poll.choices.map(({ id, label }, index) => (
                  <div
                    key={id}
                    style={{ '--slice': SLICE_COLORS[index] } as CSSProperties}
                    data-selected={id === ballot.choice || undefined}
                  >
                    <dt>
                      {label}
                      {id === ballot.choice && (
                        <span className='sr-only'> (내 선택)</span>
                      )}
                    </dt>
                    <dd>{shares[id]}%</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : (
            <p className={styles.question}>
              표가 조금 더 모이면 선택 비율을 보여드려요.
            </p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={ballotSection}
      className={styles.poll}
      aria-labelledby={headingId}
      data-story-poll={poll.slug}
      data-layout={poll.layout}
      data-state='ballot'
      data-mosun-poll={poll.slug === 'mosun' ? 'ballot' : undefined}
    >
      <Heading id={headingId} className='heading-2'>
        {poll.title ?? poll.question}
      </Heading>
      {poll.title && <p className={styles.question}>{poll.question}</p>}

      {poll.closed ? (
        <p className={styles.question}>마감된 투표입니다.</p>
      ) : (
        <form onSubmit={vote} aria-busy={pending}>
          <fieldset className={styles.choices} disabled={pending}>
            <legend className='sr-only'>투표할 선택지</legend>
            {poll.choices.map(
              (
                {
                  id,
                  label,
                  description,
                  illustration,
                  writeIn: optionWriteIn,
                },
                index
              ) =>
                optionWriteIn ? (
                  <label key={id} className={styles.other}>
                    <input
                      type='radio'
                      name={`${poll.slug}-poll-choice`}
                      value={id}
                      checked={choice === id}
                      onChange={() => setChoice(id)}
                    />
                    기타 · 직접 쓰기
                  </label>
                ) : (
                  <label
                    key={id}
                    className={
                      poll.layout === 'list' ? styles.listChoice : styles.page
                    }
                    data-side={
                      poll.layout === 'book' && index === 1
                        ? 'right'
                        : undefined
                    }
                    data-tone={index === 1 ? 'mint' : undefined}
                  >
                    {illustration && (
                      <Image
                        src={illustration}
                        alt=''
                        width={288}
                        height={228}
                        className={styles.illustration}
                        unoptimized
                      />
                    )}
                    <input
                      type='radio'
                      name={`${poll.slug}-poll-choice`}
                      value={id}
                      checked={choice === id}
                      onChange={() => setChoice(id)}
                    />
                    {poll.layout === 'list' && description ? (
                      <span className={styles.listText}>
                        <strong>{label}</strong>
                        <small>{description}</small>
                      </span>
                    ) : (
                      <>
                        {description && <span>{description}</span>}
                        <strong>{label}</strong>
                      </>
                    )}
                  </label>
                )
            )}
            {poll.layout === 'book' && (
              <span className={styles.versus} aria-hidden='true'>
                VS
              </span>
            )}
          </fieldset>

          {writeIn && (
            <div className={styles.answer}>
              <label htmlFor={answerId}>내 답변 한 줄 남기기</label>
              <input
                id={answerId}
                type='text'
                data-clarity-mask='true'
                autoComplete='off'
                value={otherAnswer}
                maxLength={OTHER_ANSWER_LIMIT}
                onChange={(event) => setOtherAnswer(event.target.value)}
                placeholder='예: 둘 다 고르지 않을래요.'
                disabled={pending}
                required
              />
              <p>투표 결과에는 ‘기타’로 집계돼요.</p>
            </div>
          )}

          {error && (
            <p className={styles.error} role='alert'>
              {error}
            </p>
          )}
          {error && !ballot ? (
            <button
              className={styles.button}
              type='button'
              onClick={() => {
                setError('');
                setLoadAttempt((attempt) => attempt + 1);
              }}
            >
              다시 시도
            </button>
          ) : (
            <button
              className={styles.button}
              type='submit'
              disabled={
                preview ||
                !ballot ||
                !choice ||
                pending ||
                (writeIn && !otherAnswer.trim())
              }
            >
              {preview
                ? '미리보기 · 투표 불가'
                : pending
                  ? '투표 중…'
                  : '투표하기'}
            </button>
          )}
        </form>
      )}
    </section>
  );
};
