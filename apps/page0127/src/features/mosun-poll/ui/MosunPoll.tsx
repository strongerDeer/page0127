'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';

import {
  MOSUN_CHOICES,
  MOSUN_VOTE_PATH,
  type MosunBallot,
  type MosunChoice,
  OTHER_ANSWER_LIMIT,
} from '../model';

import styles from './MosunPoll.module.css';

async function requestBallot(options?: RequestInit): Promise<MosunBallot> {
  const response = await fetch(MOSUN_VOTE_PATH, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : '투표 중 문제가 생겼어요. 다시 시도해주세요.'
    );
  }
  return data as MosunBallot;
}

export const MosunPoll = ({ headingLevel }: { headingLevel: 2 | 3 }) => {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  const [ballot, setBallot] = useState<MosunBallot | null>(null);
  const [choice, setChoice] = useState<MosunChoice | null>(null);
  const [otherAnswer, setOtherAnswer] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const submittedHere = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    requestBallot({ signal: controller.signal })
      .then((loaded) => {
        if (!controller.signal.aborted) setBallot(loaded);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('투표 상태를 불러오지 못했어요.');
        }
      });
    return () => controller.abort();
  }, [loadAttempt]);

  useEffect(() => {
    if (ballot?.choice && submittedHere.current) resultHeading.current?.focus();
  }, [ballot]);

  async function vote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choice || pending || !ballot || ballot.choice) return;
    if (choice === 'other' && !otherAnswer.trim()) return;
    setPending(true);
    setError('');
    try {
      const result = await requestBallot({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          choice,
          otherAnswer: choice === 'other' ? otherAnswer : null,
        }),
      });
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
        aria-labelledby='mosun-poll-heading'
        data-mosun-poll='result'
      >
        <div className={styles.result}>
          <Heading
            id='mosun-poll-heading'
            className='heading-2'
            ref={resultHeading}
            tabIndex={-1}
          >
            {resultsTitle}
          </Heading>
          {shares ? (
            <>
              <div
                aria-hidden='true'
                className={styles.donut}
                style={{
                  background: `conic-gradient(var(--poll-blue) 0 ${shares.nayounggyu}%, var(--poll-mint) 0 ${shares.nayounggyu + shares.kimjangwoo}%, var(--poll-neutral) 0 100%)`,
                }}
              >
                <div className={styles.donutCenter}>
                  <span>내 선택</span>
                  <strong>{shares[ballot.choice]}%</strong>
                </div>
              </div>
              <dl className={styles.shares}>
                {MOSUN_CHOICES.map(({ id, label }) => (
                  <div
                    key={id}
                    data-choice={id}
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
            </>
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
      className={styles.poll}
      aria-labelledby='mosun-poll-heading'
      data-mosun-poll='ballot'
    >
      <Heading id='mosun-poll-heading' className='heading-2'>
        당신의 선택은?
      </Heading>
      <p className={styles.question}>내가 안진진이라면 누구를 선택할까?</p>

      <form onSubmit={vote} aria-busy={pending}>
        <fieldset className={styles.choices} disabled={pending}>
          <legend className='sr-only'>투표할 선택지</legend>
          {MOSUN_CHOICES.map(({ id, label, description }) =>
            id === 'other' ? (
              <label key={id} className={styles.other}>
                <input
                  type='radio'
                  name='mosun-poll-choice'
                  value={id}
                  checked={choice === id}
                  onChange={() => setChoice(id)}
                />
                기타 · 직접 쓰기
              </label>
            ) : (
              <label key={id} className={styles.page} data-choice={id}>
                <input
                  type='radio'
                  name='mosun-poll-choice'
                  value={id}
                  checked={choice === id}
                  onChange={() => setChoice(id)}
                />
                <span>{description}</span>
                <strong>{label}</strong>
              </label>
            )
          )}
          <span className={styles.versus} aria-hidden='true'>
            VS
          </span>
        </fieldset>

        {choice === 'other' && (
          <div className={styles.answer}>
            <label htmlFor='mosun-poll-answer'>내 답변 한 줄 남기기</label>
            <input
              id='mosun-poll-answer'
              type='text'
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
              !ballot ||
              !choice ||
              pending ||
              (choice === 'other' && !otherAnswer.trim())
            }
          >
            {pending ? '투표 중…' : '투표하기'}
          </button>
        )}
      </form>
    </section>
  );
};
