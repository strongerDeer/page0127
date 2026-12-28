import { MEMBER_PAGES, ROOM_PAGES, pageLabel } from '@repo/quality/pages';

import { perfVerdict } from '../lib/metrics';
import { QualityHelp } from './QualityHelp';

// 최근 운영 체험 계정 측정 11회 중 10회가 충족한 내부 목표. 회귀 판정에는 사용하지 않는다.
const FEED_TARGET_MS = 1500;

import type {
  MemberCheck,
  PageMetrics,
  QualityRecord,
} from '@repo/quality/types';

const seconds = (ms: number) => (ms / 1000).toFixed(2) + '초';
const average = (pages: PageMetrics[]) =>
  pages.length
    ? Number(
        (
          pages.reduce((total, p) => total + p.lighthouse.performance, 0) /
          pages.length
        ).toFixed(1)
      )
    : undefined;
const feedTime = (r?: QualityRecord) =>
  r?.memberChecks?.find((c) => c.name === 'feed' && c.formFactor === 'mobile');

const scoreCard = (
  name: string,
  pages: PageMetrics[] = [],
  previous: PageMetrics[] = []
) => {
  const score = average(pages);
  const before = average(previous);
  const samePages =
    previous.length === pages.length &&
    pages.every((p) => previous.some((q) => p.name === q.name));
  const grade = score === undefined ? 'neutral' : perfVerdict(score);
  const delta =
    samePages && before !== undefined && score !== undefined
      ? Number((score - before).toFixed(1))
      : undefined;
  return {
    name,
    value: score === undefined ? '미측정' : score.toFixed(1) + '점',
    status: {
      pass: '양호',
      warn: '개선 필요',
      fail: '낮음',
      neutral: '비교 불가',
    }[grade],
    color: {
      pass: 'text-emerald-700',
      warn: 'text-amber-800',
      fail: 'text-red-700',
      neutral: 'text-text-subtle',
    }[grade],
    help: (
      <>
        <p>
          공개 화면은 <strong>90점 이상 양호</strong>, 50점 이상 90점 미만 개선
          필요, 50점 미만 낮음으로 표시합니다.
        </p>
        <p>비로그인 화면 {pages.length}개의 Lighthouse 성능 점수 평균입니다.</p>
      </>
    ),
    change:
      delta === undefined
        ? undefined
        : delta === 0
          ? '직전과 동일'
          : '직전보다 ' +
            Math.abs(delta).toFixed(1) +
            '점 ' +
            (delta > 0 ? '상승' : '하락'),
  };
};

export const QualityOverview = ({
  record,
  previous,
}: {
  record: QualityRecord;
  previous?: QualityRecord;
}) => {
  const lowest = Math.min(...record.pages.map((p) => p.lighthouse.performance));
  const names = record.pages
    .filter((p) => p.lighthouse.performance === lowest)
    .map((p) => pageLabel(p.name));
  const failures =
    record.memberChecks?.filter((c) => c.error && c.error !== 'fixture')
      .length ?? 0;
  const feed = feedTime(record);
  const ready = feed?.readyMs;
  const before = feedTime(previous)?.readyMs;
  const kb = record.bundle.totalFirstLoadKb;
  const sameBasis = previous?.bundle.basis === record.bundle.basis;
  const oldKb = sameBasis ? previous?.bundle.totalFirstLoadKb : undefined;
  const comparable = kb > 0 && oldKb !== undefined && oldKb > 0;
  const increased = comparable && kb > oldKb;
  const warning = record.regressions?.some((r) => r.metric === 'bundle');
  const gzip = record.bundle.basis === 'gzip-common-v2';
  const cards = [
    scoreCard('공개 모바일', record.pages, previous?.pages),
    scoreCard('공개 데스크톱', record.desktopPages, previous?.desktopPages),
    {
      name: '라운지 첫 카드 표시',
      value:
        ready !== undefined
          ? seconds(ready)
          : feed?.error
            ? '측정 실패'
            : '미측정',
      help: (
        <>
          <p>
            라운지를 연 뒤 첫 활동 카드가 보일 때까지의 시간입니다. 체험
            계정으로 모바일 폭(390px)에서 3번 측정한 중앙값입니다.
          </p>
          <p>
            이 서비스의 내부 목표는{' '}
            <strong>{FEED_TARGET_MS / 1000}초 이하</strong>입니다. 네트워크와
            CPU 제한은 없습니다.
          </p>
        </>
      ),
      status:
        ready === undefined
          ? ''
          : ready <= FEED_TARGET_MS
            ? '목표 이내'
            : '목표 초과',
      color:
        ready !== undefined && ready <= FEED_TARGET_MS
          ? 'text-emerald-700'
          : 'text-amber-800',
      change:
        ready !== undefined && before !== undefined
          ? '직전 ' + seconds(before)
          : undefined,
    },
    {
      name: gzip ? '초기 공통 JS' : '초기 JS',
      value: kb > 0 ? kb + ' KB' : '미측정',
      help: (
        <>
          <p>
            {gzip
              ? '모든 화면에서 처음 받는 공통 자바스크립트의 gzip 압축 용량입니다. 화면별 추가 코드는 제외합니다.'
              : '이전 측정 방식의 초기 자바스크립트 용량입니다.'}
          </p>
          <p>
            같은 방식으로 측정한 직전 값보다 <strong>10% 이상 증가</strong>하면
            회귀 여부를 확인합니다.
          </p>
        </>
      ),
      status: !comparable
        ? ''
        : warning
          ? '확인 필요'
          : increased
            ? '증가'
            : kb === oldKb
              ? ''
              : '감소',
      color: warning
        ? 'text-amber-800'
        : comparable && kb < oldKb
          ? 'text-emerald-700'
          : 'text-text-subtle',
      change: !comparable
        ? undefined
        : kb === oldKb
          ? '직전과 동일'
          : '직전 ' + oldKb + ' KB',
    },
  ];
  return (
    <header className='space-y-4'>
      <div className='flex flex-wrap items-baseline justify-between gap-2'>
        <h1 className='text-xl font-bold tracking-tight'>품질 현황</h1>
        <span className='text-xs text-text-subtle'>
          {new Date(record.timestamp).toLocaleString('ko-KR', {
            timeZone: 'Asia/Seoul',
          })}{' '}
          · {record.gitRef}
        </span>
      </div>
      <div className='flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm'>
        {failures > 0 && (
          <a href='#member' className='font-bold text-red-700'>
            회원 화면 검사 실패 {failures}건
          </a>
        )}
        {names.length > 0 && (
          <a href='#public'>
            모바일 최저{' '}
            <strong>
              {names.slice(0, 3).join(' · ')}
              {names.length > 3 && ' 외 ' + (names.length - 3) + '개'} {lowest}
              점
            </strong>
          </a>
        )}
        {record.regressions?.length === 0 && (
          <span className='text-text-subtle'>직전 대비 확정 회귀 없음</span>
        )}
      </div>
      <div className='grid grid-cols-2 gap-2 lg:grid-cols-4'>
        {cards.map(({ name, value, help, status, color, change }) => (
          <div
            key={name}
            className='min-w-0 rounded-xl border border-line bg-card px-3 pb-3 pt-2 sm:px-4 sm:pb-4 sm:pt-3'
          >
            <div className='flex items-center justify-between gap-0.5'>
              <p className='break-keep text-xs font-semibold text-text-body sm:text-sm'>
                {name}
              </p>
              <QualityHelp label={name}>{help}</QualityHelp>
            </div>
            <p className='my-1 flex flex-wrap items-baseline gap-x-2'>
              <strong className='text-xl tabular-nums tracking-tight sm:text-2xl'>
                {value}
              </strong>
              {status && (
                <span className={'text-xs font-bold ' + color}>{status}</span>
              )}
            </p>
            {change && (
              <p className='text-xs font-medium tabular-nums'>{change}</p>
            )}
          </div>
        ))}
      </div>
    </header>
  );
};

const MemberTime = ({
  row,
  longest,
  next,
}: {
  row?: MemberCheck;
  longest: number;
  next?: boolean;
}) => {
  if (!row) return <>미측정</>;
  if (row.error === 'fixture') return <>미측정 · 테스트 서재 미설정</>;
  if (row.error === 'privacy')
    return <strong className='text-red-700'>비공개 테스트 표식 노출</strong>;
  if (row.readyMs === undefined)
    return next ? (
      <>—</>
    ) : (
      <strong className='text-red-700'>
        {row.error === 'login' ? '로그인 실패' : '표시 실패'}
      </strong>
    );
  if (next)
    return row.error === 'next' ? (
      <strong className='text-red-700'>실패</strong>
    ) : row.nextMs === undefined ? (
      <>—</>
    ) : (
      <>{seconds(row.nextMs)}</>
    );
  return row.readyMs === longest ? (
    <strong className='text-text-strong'>{seconds(row.readyMs)}</strong>
  ) : (
    <>{seconds(row.readyMs)}</>
  );
};

export const MemberResults = ({
  checks,
  previous,
}: {
  checks?: MemberCheck[];
  previous?: MemberCheck[];
}) => {
  const factors = ['mobile', 'desktop'] as const;
  const longest = (ff: MemberCheck['formFactor']) =>
    Math.max(
      ...(checks ?? [])
        .filter((c) => c.formFactor === ff)
        .map((c) => c.readyMs ?? -1)
    );
  const maxima = { mobile: longest('mobile'), desktop: longest('desktop') };
  const rows = MEMBER_PAGES.flatMap<{
    name: string;
    label: string;
    next: boolean;
  }>(({ name, label }) =>
    name === 'feed'
      ? [
          { name, label, next: false },
          { name, label: '다음 묶음', next: true },
        ]
      : [{ name, label, next: false }]
  );
  rows.push(
    ...ROOM_PAGES.map(({ name }) => ({
      name,
      label: pageLabel(name),
      next: false,
    }))
  );
  return (
    <section>
      <div className='flex items-center gap-1'>
        <h2 className='text-base font-bold'>첫 콘텐츠 표시 시간</h2>
        <QualityHelp label='회원 화면 측정 방법'>
          <p>
            짧을수록 좋습니다. 각 열에서{' '}
            <strong>가장 오래 걸린 첫 표시 시간</strong>을 굵게 표시합니다.
          </p>
          <p>
            체험 계정 또는 비로그인으로 3회 측정한 중앙값입니다. 모바일 390px,
            데스크톱 1350px이며 네트워크와 CPU는 제한하지 않습니다.
          </p>
          <p>
            라운지는 첫 활동 카드가 보일 때까지 잽니다. 다음 묶음은 스크롤 후
            걸린 시간으로 따로 표시합니다.
          </p>
          <p>
            자라는 서재는 첫 책장이 그려질 때까지 잽니다. 이미지 전송량은 이후
            3초까지 완료된 요청의 중앙값이며, 실패와 대기는 세 측정 중 가장
            많았던 횟수입니다.
          </p>
        </QualityHelp>
      </div>
      {!checks?.length ? (
        <p className='mt-2 text-sm text-text-subtle'>
          이번 기록에는 로그인 검사 결과가 없습니다.
        </p>
      ) : (
        <table className='mt-2 w-full table-fixed text-right text-sm tabular-nums'>
          <thead className='bg-muted text-xs text-text-subtle'>
            <tr>
              <th scope='col' className='px-2 py-2.5 text-left sm:px-4'>
                화면
              </th>
              <th scope='col' className='px-2 sm:px-4'>
                모바일 폭
              </th>
              <th scope='col' className='px-2 sm:px-4'>
                데스크톱
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, label, next }) => (
              <tr
                key={name + label}
                className={
                  next
                    ? 'text-xs text-text-subtle'
                    : 'border-t border-line-soft'
                }
              >
                <th
                  scope='row'
                  className={
                    'text-left font-medium px-2 sm:px-4 ' +
                    (next ? 'pb-3' : name === 'feed' ? 'pt-3 pb-1' : 'py-3')
                  }
                >
                  {next && (
                    <>
                      <span aria-hidden>↳ </span>
                      <span className='sr-only'>라운지 </span>
                    </>
                  )}
                  {label}
                </th>
                {factors.map((ff) => {
                  const row = checks.find(
                    (c) => c.name === name && c.formFactor === ff
                  );
                  const before = previous?.find(
                    (c) => c.name === name && c.formFactor === ff
                  );
                  const images = row?.roomImages;
                  return (
                    <td
                      key={ff}
                      className={
                        'px-2 sm:px-4 ' +
                        (next ? 'pb-3' : name === 'feed' ? 'pt-3 pb-1' : 'py-3')
                      }
                    >
                      <MemberTime next={next} longest={maxima[ff]} row={row} />
                      {images && (
                        <div className='mt-1 text-xs text-text-subtle'>
                          이미지 {images.transferKb}KB · 실패 {images.failed} ·
                          대기 {images.pending}
                          <div>
                            {!before
                              ? '첫 기준값'
                              : before.readyMs === undefined ||
                                  !before.roomImages
                                ? '직전 미측정'
                                : `직전 ${seconds(before.readyMs)} · ${before.roomImages.transferKb}KB`}
                          </div>
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
};
