'use client';

import { useState, useTransition } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { ExternalLink, RefreshCw } from 'lucide-react';

import { AdminSelect } from '@/shared/ui/AdminSelect';

import {
  type BingoMetrics,
  type Edition,
  moments,
  normalizeLabel,
  rankLabels,
  titleLimit,
  validateLabels,
  validateTitle,
} from '@/entities/reader-bingo/moments';
import {
  type BingoSource,
  sourceLabels,
  sources,
} from '@/entities/reader-bingo/sources';

import { type CreatePost, ThreadPosts } from './ThreadPosts';

import styles from './manager.module.css';

type Props = {
  selected: Edition;
  editions: Pick<Edition, 'version' | 'created_at'>[];
  metrics: BingoMetrics;
  createPost: CreatePost;
  publish: (
    version: number,
    previousTitle: string,
    title: string,
    labels: string[]
  ) => Promise<{ error: string | null }>;
};
const format = (n: number) => n.toLocaleString('ko-KR');
const pct = (n: number, total: number) =>
  total ? ((100 * n) / total).toFixed(1) + '%' : '—';
const date = (value: string) =>
  new Date(value).toLocaleString('sv-SE', {
    timeZone: 'Asia/Seoul',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

export const BingoManager = ({
  selected,
  editions,
  metrics,
  createPost,
  publish,
}: Props) => {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [index, select] = useState(0);
  const [title, setTitle] = useState(selected.title);
  const [draft, setDraft] = useState(selected.labels);
  const [message, setMessage] = useState('');
  const current = editions[0].version === selected.version;
  const changedLabels = draft.some(
    (text, i) => normalizeLabel(text) !== selected.labels[i]
  );
  const dirty = changedLabels || title.trim() !== selected.title;
  const titleIssue = validateTitle(title);
  const labelIssue = validateLabels(draft);
  const [filter, setFilter] = useState<BingoSource | 'all'>('all');
  const { visitors, signups, guests, downloads } = metrics;
  const { participants, counts } =
    filter === 'all' ? metrics : metrics.sources[filter];
  const cards = [
    ['방문자 수', format(visitors), '처음 화면을 연 브라우저'],
    [
      '참여자 수',
      format(metrics.participants),
      visitors
        ? '참여율 ' + pct(metrics.participants, visitors)
        : '첫 체크 기준',
    ],
    ['이미지 저장', downloads.toLocaleString('ko-KR'), 'PNG 저장 버튼 클릭 수'],
    [
      '회원가입 전환율',
      pct(signups, guests),
      '비회원 ' +
        guests.toLocaleString('ko-KR') +
        '명 중 ' +
        signups.toLocaleString('ko-KR') +
        '명 가입',
    ],
  ];
  function save() {
    setMessage('');
    start(async () => {
      try {
        const { error } = await publish(
          selected.version,
          selected.title,
          title,
          draft
        );
        if (error) {
          setMessage(error);
          return;
        }
        setEditing(false);
        router.replace('/admin/bingo');
        router.refresh();
      } catch {
        setMessage(
          '저장 결과를 확인할 수 없어요. 새로고침 후 버전을 확인해 주세요.'
        );
      }
    });
  }
  return (
    <section className={styles.panel}>
      <header>
        <h1>{selected.title}</h1>
        <Link prefetch={false} target='_blank' href='/book-bingo'>
          참여 화면 <ExternalLink size={14} />
        </Link>
      </header>
      <div className={styles.toolbar}>
        <AdminSelect
          label='문항 버전'
          className='min-h-9 whitespace-normal data-[size=default]:h-auto *:data-[slot=select-value]:line-clamp-none *:data-[slot=select-value]:text-balance'
          value={selected.version}
          disabled={pending || editing}
          onValueChange={(version) =>
            start(() => router.push('/admin/bingo?version=' + version))
          }
          options={editions.map((row, i) => ({
            value: row.version,
            label: (
              <>
                <span className='inline-block whitespace-nowrap'>
                  {i === 0 ? '현재 · ' : ''}버전 {row.version}
                </span>{' '}
                <span className='inline-block whitespace-nowrap'>
                  ({date(row.created_at)})
                </span>
              </>
            ),
          }))}
        />
        <button
          disabled={pending || editing}
          className={styles.refresh}
          aria-label='통계 새로고침'
          onClick={() => start(() => router.refresh())}
        >
          <RefreshCw size={15} />
          {pending && !editing ? '갱신 중…' : '새로고침'}
        </button>
      </div>
      <div className={styles.summary}>
        {cards.map(([title, value, note]) => (
          <div key={title}>
            <span>{title}</span>
            <strong>{value}</strong>
            <small>{note}</small>
          </div>
        ))}
      </div>
      <details>
        <summary>집계 기준 · 버전별 누적</summary>
        <p>
          버전별로 처음 화면을 연 경로에 방문, 참여, 저장과 가입을 모두
          집계합니다. 다른 경로로 다시 와도 한 번만 세며, 한 칸 이상 체크하면
          참여로 봅니다. 스레드 전용 링크를 다른 곳에 공유해도 스레드로
          집계돼요. 경로를 알 수 없으면 직접·기타에 포함합니다. 식별 쿠키는
          30일간 유지되며, 다른 기기에서 참여하거나 쿠키를 지우면 새 참여자가
          됩니다. 로그인한 관리자와 체험 계정은 제외합니다.
        </p>
        <p>
          선택 순위는 마지막 체크 상태로 계산합니다. 체크를 해제하거나 다시 하면
          선택 수가 줄어듭니다. PNG 저장은 여러 번 누르면 각각 세며 미리보기와
          길게 눌러 저장한 횟수는 제외합니다.
        </p>
        <p>
          비회원으로 처음 참여한 브라우저 중 7일 안에 같은 브라우저에서 신규
          가입을 완료한 비율입니다. 가장 최근에 참여한 버전에 한 번만
          반영합니다. 기존 회원의 로그인은 제외합니다.
        </p>
      </details>
      {!editing && (
        <>
          <div className={styles.bar}>
            <h2>유입 경로별 성과</h2>
          </div>
          <div className={styles.scroll}>
            <table className={styles.traffic} aria-label='유입 경로별 성과'>
              <thead>
                <tr>
                  <th scope='col'>유입 경로</th>
                  <th scope='col'>방문</th>
                  <th scope='col'>참여</th>
                  <th scope='col'>저장</th>
                  <th scope='col'>가입</th>
                  <th scope='col'>가입률</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((source) => {
                  const row = metrics.sources[source];
                  return (
                    <tr key={source}>
                      <th scope='row'>{sourceLabels[source]}</th>
                      <td>{format(row.visitors)}</td>
                      <td>
                        {format(row.participants)}
                        <small>{pct(row.participants, row.visitors)}</small>
                      </td>
                      <td>{format(row.downloads)}</td>
                      <td>
                        {format(row.signups)}
                        <small>비회원 {format(row.guests)}명</small>
                      </td>
                      <td>{pct(row.signups, row.guests)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={styles.legend}>
            참여율은 방문자 기준, 가입률은 비회원 참여자 중 7일 내 가입한
            비율이에요.
          </p>
          <ThreadPosts
            posts={metrics.posts}
            current={current}
            createPost={createPost}
          />
        </>
      )}

      <div className={styles.bar}>
        <h2>{editing ? '제목·문항 수정' : '문항별 선택 순위'}</h2>
        {current && !editing && (
          <button className={styles.primary} onClick={() => setEditing(true)}>
            제목·문항 수정
          </button>
        )}
        {!current && <span>지난 버전 · 읽기 전용</span>}
      </div>
      {editing ? (
        <>
          <div className={styles.titleField}>
            <label htmlFor='bingo-title'>빙고 제목</label>
            <small>
              {Array.from(title).length}/{titleLimit}자
            </small>
            <input
              id='bingo-title'
              value={title}
              disabled={pending}
              onChange={(e) => {
                setTitle(e.target.value);
                setMessage('');
              }}
            />
            <p>
              제목만 바꾸면 기존 통계가 유지돼요. 참여 화면과 공유 이미지에 함께
              반영됩니다.
            </p>
            {titleIssue && <p role='alert'>{titleIssue}</p>}
          </div>
          <div className={styles.edit}>
            <div className={styles.grid}>
              {draft.map((text, i) => (
                <button
                  key={i}
                  aria-label={i + 1 + '번 수정'}
                  aria-pressed={index === i}
                  onClick={() => {
                    select(i);
                    setMessage('');
                  }}
                >
                  <svg
                    width={17}
                    height={17}
                    viewBox='0 0 24 24'
                    aria-hidden='true'
                    fill='none'
                    stroke='currentColor'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth='2'
                  >
                    <path d={moments[i].icon} />
                  </svg>
                  <span>{normalizeLabel(text)}</span>
                </button>
              ))}
            </div>
            <div className={styles.form}>
              <label htmlFor='prompt'>{index + 1}번 문항</label>
              <textarea
                id='prompt'
                rows={3}
                maxLength={64}
                disabled={pending}
                value={draft[index]}
                onChange={(e) => {
                  const text = e.target.value;
                  setDraft(draft.map((t, i) => (i === index ? text : t)));
                  setMessage('');
                }}
              />
              <p>
                칸을 눌러 문항을 고르세요. 한 줄에 7자 정도, 최대 3줄까지 입력할
                수 있어요. 줄바꿈은 저장 이미지에도 반영됩니다.
              </p>
              <p>
                문항을 바꾸면 새 버전이 즉시 적용되고 새 통계가 시작됩니다. 이전
                문항과 통계는 그대로 남습니다.
              </p>
              {labelIssue && <p role='alert'>{labelIssue}</p>}
            </div>
          </div>
          <div className={styles.saveBar}>
            {message && <p role='alert'>{message}</p>}
            <div className={styles.buttons}>
              <button
                disabled={pending}
                onClick={() => {
                  setTitle(selected.title);
                  setDraft(selected.labels);
                  setEditing(false);
                  setMessage('');
                }}
              >
                취소
              </button>
              <button
                disabled={!dirty || !!titleIssue || !!labelIssue || pending}
                onClick={save}
                className={styles.primary}
              >
                {pending
                  ? '저장 중…'
                  : changedLabels
                    ? '새 버전 저장'
                    : dirty
                      ? '제목 저장'
                      : '저장'}
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div
            className={styles.filters}
            role='group'
            aria-label='문항 순위 유입 경로'
          >
            {(['all', ...sources] as const).map((key) => (
              <button
                key={key}
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {key === 'all' ? '전체' : sourceLabels[key]}
              </button>
            ))}
          </div>
          {!participants && (
            <p>아직 참여자가 없어요. 첫 체크가 들어오면 순위가 표시됩니다.</p>
          )}
          <table aria-label='문항별 선택 순위'>
            <thead>
              <tr>
                <th>순위</th>
                <th>문항</th>
                <th>선택 수</th>
                <th>선택률</th>
              </tr>
            </thead>
            <tbody>
              {rankLabels(selected.labels, counts).map(
                ({ index: i, count, rank, text }) => (
                  <tr key={i}>
                    <td>{count ? rank : '—'}</td>
                    <td>
                      {text.replaceAll('\n', ' ')}
                      <div className={styles.track}>
                        <div
                          style={{
                            width: participants
                              ? pct(count, participants)
                              : '0%',
                          }}
                        />
                      </div>
                    </td>
                    <td>{count.toLocaleString('ko-KR')}</td>
                    <td>{pct(count, participants)}</td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
};
