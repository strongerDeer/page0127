import { MEMBER_PAGES, pageLabel } from '@repo/quality/pages';

import { perfVerdict } from '../lib/metrics';

import type { RumWindow } from '../api/getQualityDashboard';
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
    note: pages.length ? pages.length + '개 화면 평균' : '측정값 없음',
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
  const failures = record.memberChecks?.filter((c) => c.error).length ?? 0;
  const feed = feedTime(record);
  const ready = feed?.readyMs;
  const before = feedTime(previous)?.readyMs;
  const kb = record.bundle.totalFirstLoadKb;
  const oldKb = previous?.bundle.totalFirstLoadKb;
  const cards = [
    scoreCard('공개 모바일', record.pages, previous?.pages),
    scoreCard('공개 데스크톱', record.desktopPages, previous?.desktopPages),
    {
      name: '라운지 첫 기록',
      value:
        ready !== undefined
          ? seconds(ready)
          : feed?.error
            ? '측정 실패'
            : '미측정',
      note: '체험 계정 · 390px',
      status: '짧을수록 좋음',
      color: 'text-text-body',
      change:
        ready !== undefined && before !== undefined
          ? '직전 ' + seconds(before)
          : undefined,
    },
    {
      name: '첫 로드 JS',
      value: kb + ' KB',
      note: '공통 코드 · gzip',
      status: '작을수록 좋음',
      color: 'text-text-body',
      change: oldKb !== undefined ? '직전 ' + oldKb + ' KB' : undefined,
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
        {cards.map(({ name, value, note, status, color, change }) => (
          <div
            key={name}
            className='rounded-xl border border-line bg-card p-3 sm:p-4'
          >
            <p className='text-sm font-semibold text-text-body'>{name}</p>
            <p className='my-1 flex flex-wrap items-baseline gap-x-2'>
              <strong className='text-xl tabular-nums tracking-tight sm:text-2xl'>
                {value}
              </strong>
              <span className={'text-xs font-bold ' + color}>{status}</span>
            </p>
            {change && (
              <p className='text-xs font-medium tabular-nums'>{change}</p>
            )}
            <p className='mt-1 text-xs text-text-subtle'>{note}</p>
          </div>
        ))}
      </div>
      <p className='text-xs text-text-subtle'>
        공개 화면은 <strong>90점 이상 양호</strong> · 50점 이상 90점 미만 개선
        필요 · 50점 미만 낮음
      </p>
      <nav
        aria-label='품질 항목'
        className='flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-primary'
      >
        <a href='#member'>회원 화면</a>
        <a href='#public'>공개 화면</a>
        <a href='#field'>실사용 지표</a>
        <a href='#health'>코드와 SEO</a>
      </nav>
    </header>
  );
};

const MemberTime = ({
  row,
  longest,
}: {
  row?: MemberCheck;
  longest: number;
}) => {
  if (!row) return <>미측정</>;
  if (row.readyMs === undefined)
    return (
      <strong className='text-red-700'>
        {row.error === 'login' ? '로그인 실패' : '표시 실패'}
      </strong>
    );
  return (
    <>
      {row.readyMs === longest ? (
        <strong>{seconds(row.readyMs)}</strong>
      ) : (
        seconds(row.readyMs)
      )}
      {row.name === 'feed' && (
        <span className='mt-1 block text-xs text-text-subtle'>
          다음 묶음{' '}
          {row.error === 'next' ? (
            <strong className='text-red-700'>실패</strong>
          ) : row.nextMs === undefined ? (
            '없음'
          ) : (
            seconds(row.nextMs)
          )}
        </span>
      )}
    </>
  );
};

export const MemberResults = ({ checks }: { checks?: MemberCheck[] }) => {
  const longest = (ff: MemberCheck['formFactor']) =>
    Math.max(
      ...(checks ?? [])
        .filter((c) => c.formFactor === ff)
        .map((c) => c.readyMs ?? -1)
    );
  const maxima = { mobile: longest('mobile'), desktop: longest('desktop') };
  return (
    <section id='member' className='scroll-mt-24'>
      <h2 className='text-lg font-bold'>회원 화면 · 콘텐츠 표시 시간</h2>
      {!checks?.length ? (
        <p className='mt-2 text-sm text-text-subtle'>
          이번 기록에는 로그인 검사 결과가 없습니다.
        </p>
      ) : (
        <>
          <p className='mt-1 text-xs leading-relaxed text-text-subtle'>
            짧을수록 좋습니다. 각 열에서{' '}
            <strong className='text-foreground'>
              가장 오래 걸린 첫 표시 시간
            </strong>
            을 굵게 표시합니다.
          </p>
          <table className='mt-3 w-full table-fixed text-right text-sm tabular-nums'>
            <thead className='text-xs text-text-subtle'>
              <tr>
                <th className='py-2 text-left'>화면</th>
                <th>모바일 폭</th>
                <th>데스크톱</th>
              </tr>
            </thead>
            <tbody>
              {MEMBER_PAGES.map((p) => (
                <tr
                  className='border-t border-line-soft align-top'
                  key={p.name}
                >
                  <th scope='row' className='py-3 text-left font-medium'>
                    {p.label}
                  </th>
                  {(['mobile', 'desktop'] as const).map((ff) => (
                    <td className='py-3' key={ff}>
                      <MemberTime
                        longest={maxima[ff]}
                        row={checks.find(
                          (c) => c.name === p.name && c.formFactor === ff
                        )}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <details className='text-xs leading-relaxed text-text-subtle'>
            <summary className='cursor-pointer font-semibold'>
              회원 화면 측정 방법
            </summary>
            체험 계정으로 각 화면을 3번 열어 중앙값을 표시합니다. 창 너비만
            다르고 네트워크와 CPU 제한은 없습니다. 라운지는 첫 활동 카드와
            스크롤 후 다음 묶음이 보일 때까지의 시간을 따로 잽니다.
          </details>
        </>
      )}
    </section>
  );
};

const names: Record<string, string> = {
  '/feed': '라운지',
  '/[username]': '서재',
  '/[username]/[bookId]': '서재 책 상세',
  '/books/all': '전체 도서',
  '/blog': '책 이야기',
  '/blog/[slug]': '책 이야기 상세',
  '/': '메인',
  '/login': '로그인',
  '/books/info/[id]': '공개 책 정보',
  '/book-calendar': '책 달력',
  '/taste-test': '독서 성향 테스트',
  '/notifications': '알림',
  '/settings': '설정',
  '/search': '리더 찾기',
  '/books/add': '책 추가',
  '/typing/christmas-carol': '캐럴 필사',
  '/typing/little-prince': '어린 왕자 필사',
  '/sentence': '오늘의 문장',
};
export const RouteResults = ({ rum }: { rum: RumWindow | null }) => {
  return (
    <section className='pt-3'>
      <h3 className='text-base font-bold'>
        화면별 실사용 LCP · 최근 {rum?.windowDays ?? 28}일
      </h3>
      {!rum?.routes?.length ? (
        <p className='mt-3 text-sm'>
          {rum
            ? '수집된 표본이 없습니다.'
            : '실사용 통계를 불러오지 못했습니다.'}
        </p>
      ) : (
        <>
          <p className='my-3 text-xs leading-relaxed text-text-subtle'>
            방문 4건 중 3건에서 주요 콘텐츠가 표시된 시간입니다. 10건 미만은
            수치를 숨기고 30건 미만은 참고용으로만 표시해요.{' '}
            {rum.truncated && '최근 수집분만 집계됐습니다.'}분류 변경 전의 책
            달력과 성향 테스트 기록은 서재에 섞여 있을 수 있습니다.
          </p>
          <table className='w-full text-right text-sm tabular-nums'>
            <thead>
              <tr>
                <th className='w-1/2 text-left'>화면</th>
                <th>표본</th>
                <th>LCP p75</th>
              </tr>
            </thead>
            <tbody>
              {rum.routes.map(({ route, summary: s }) => (
                <tr className='border-t border-line-soft' key={route}>
                  <th
                    scope='row'
                    className='break-all py-2 text-left font-normal'
                  >
                    {names[route] ?? route}
                  </th>
                  <td>{s.count}건</td>
                  <td>
                    {s.confidence === 'ok'
                      ? seconds(s.p75)
                      : s.confidence === 'low'
                        ? seconds(s.p75) + ' · 참고'
                        : '표본 부족'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
};
