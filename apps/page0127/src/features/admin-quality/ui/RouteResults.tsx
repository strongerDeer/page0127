import {
  rateRumValue,
  RUM_MIN_SAMPLES,
  RUM_THRESHOLDS,
} from '@repo/quality/rum';

import type { RumWindow } from '../api/getQualityDashboard';

const names: Record<string, string> = {
  '/library/[id]': '서재 하위 화면',
  '/dashboard/[id]': '대시보드 하위 화면',
  '/[username]/[bookId]/edit': '독서 기록 수정',
  '/about': '서비스 소개',
  '/library/room': '자라는 서재',
  '/library/manage': '서재 관리',
  '/library/preview': '서재 미리보기',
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

const [good, limit] = RUM_THRESHOLDS.lcp;
const { value, verdict } = RUM_MIN_SAMPLES;
const bands = {
  good: { label: '양호', style: 'text-emerald-700', fill: 'bg-emerald-600' },
  'needs-improvement': {
    label: '개선 필요',
    style: 'text-amber-800',
    fill: 'bg-amber-500',
  },
  poor: { label: '느림', style: 'text-red-700', fill: 'bg-red-600' },
};

// 반올림 때문에 2.501초가 양호한 2.50초로 읽히지 않게 한다.
const duration = (ms: number) => {
  const rounded = (ms / 1000).toFixed(2);
  return rateRumValue('lcp', Number(rounded) * 1000) === rateRumValue('lcp', ms)
    ? rounded + '초'
    : '> ' + rounded + '초';
};

export const RouteResults = ({ rum }: { rum: RumWindow | null }) => {
  const routes = rum?.routes ?? [];
  const shown = routes
    .filter(({ summary: s }) => s.confidence === 'ok' || s.confidence === 'low')
    .sort((a, b) => b.summary.p75 - a.summary.p75);
  const insufficient = routes.filter(
    ({ summary: s }) => s.confidence === 'too-few' || s.confidence === 'none'
  );
  const reliable = shown.filter(({ summary: s }) => s.confidence === 'ok');
  const slow = reliable.filter(({ summary }) => summary.p75 > good);
  const summaryText = () => {
    if (!reliable.length) return '아직 판정할 수 있는 화면이 없어요.';
    if (reliable.length === 1) {
      const { route, summary } = reliable[0];
      const speed = bands[rateRumValue('lcp', summary.p75)].label;
      return `${names[route] ?? route} ${duration(summary.p75)} · ${speed} (표본 ${summary.count}건)`;
    }
    return slow.length
      ? `표본이 충분한 ${reliable.length}개 화면 중 ${slow.length}개가 양호 기준을 넘었어요.`
      : `표본이 충분한 ${reliable.length}개 화면 모두 양호해요.`;
  };
  const watch = shown.filter(
    ({ summary: s }) => s.confidence === 'low' && s.p75 > good
  );
  const scale = Math.max(limit * 1.25, shown[0]?.summary.p75 ?? 0);
  return (
    <section className='space-y-3 pt-3'>
      <div className='flex flex-wrap items-baseline justify-between gap-2'>
        <h3 className='text-base font-bold'>화면별 실사용 LCP</h3>
        <span className='text-xs text-text-subtle'>
          최근 {rum?.windowDays ?? 28}일
          {rum?.truncated && ' · 최근 수집분만 집계'}
        </span>
      </div>
      {!routes.length ? (
        <p className='text-sm'>
          {rum
            ? '수집된 표본이 없습니다.'
            : '실사용 통계를 불러오지 못했습니다.'}
        </p>
      ) : (
        <>
          {!!shown.length && (
            <>
              <div className='space-y-1 text-sm leading-relaxed'>
                <p>
                  <strong>{summaryText()}</strong>
                </p>
                {!!watch.length && (
                  <p>
                    <strong>
                      {watch
                        .slice(0, 2)
                        .map(({ route }) => names[route] ?? route)
                        .join(' · ')}
                      {watch.length > 2
                        ? ' 외 ' + (watch.length - 2) + '개 화면'
                        : ''}
                    </strong>
                    의 표시 시간이 {good / 1000}초를 넘었어요. 아직 표본이 적어
                    참고용입니다.
                  </p>
                )}
              </div>
              <div className='space-y-1 text-xs leading-relaxed text-text-subtle'>
                <p>
                  방문 4건 중 3건에서 주요 콘텐츠가 보이기까지 걸린
                  시간(p75)입니다. 짧을수록 좋아요.
                </p>
                <p className='flex flex-wrap gap-x-4 gap-y-1'>
                  <strong className={bands.good.style}>
                    양호 {good / 1000}초 이하
                  </strong>
                  <strong className={bands['needs-improvement'].style}>
                    개선 필요 {good / 1000}초 초과 ~ {limit / 1000}초 이하
                  </strong>
                  <strong className={bands.poor.style}>
                    느림 {limit / 1000}초 초과
                  </strong>
                </p>
              </div>
              <table className='w-full table-fixed text-right text-sm tabular-nums'>
                <caption className='sr-only'>
                  콘텐츠 표시 시간이 긴 순서입니다. 표본 {verdict}건 미만은
                  참고용입니다.
                </caption>
                <thead className='text-xs text-text-subtle'>
                  <tr>
                    <th scope='col' className='pb-2 text-left'>
                      화면
                    </th>
                    <th scope='col' className='w-20 pb-2 sm:w-2/5'>
                      LCP p75
                    </th>
                    <th scope='col' className='w-20 pb-2 sm:w-28'>
                      속도 구간
                    </th>
                    <th scope='col' className='hidden w-32 pb-2 sm:table-cell'>
                      표본
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(({ route, summary: s }) => {
                    const band = bands[rateRumValue('lcp', s.p75)];
                    const sample = (
                      <>
                        {s.count}건
                        {s.confidence === 'low' && (
                          <span className='font-semibold'> · 참고용</span>
                        )}
                      </>
                    );
                    return (
                      <tr key={route} className='border-t border-line-soft'>
                        <th
                          scope='row'
                          className='break-words py-3 pr-1 text-left font-medium'
                        >
                          {names[route] ?? route}
                          <span className='mt-0.5 block text-xs font-normal text-text-subtle sm:hidden'>
                            {sample}
                          </span>
                        </th>
                        <td className='py-3'>
                          <div className='flex items-center justify-end gap-3'>
                            <div
                              aria-hidden='true'
                              className='relative hidden h-1.5 flex-1 rounded-full bg-muted sm:block'
                            >
                              <div
                                className={'h-full rounded-full ' + band.fill}
                                style={{
                                  width:
                                    Math.min(100, (s.p75 / scale) * 100) + '%',
                                }}
                              />
                              <span
                                className='absolute -top-1 h-3.5 border-l border-text-subtle'
                                style={{ left: (good / scale) * 100 + '%' }}
                              />
                            </div>
                            <strong className='sm:w-24'>
                              {duration(s.p75)}
                            </strong>
                          </div>
                        </td>
                        <td className={'text-xs font-bold ' + band.style}>
                          {band.label}
                        </td>
                        <td className='hidden text-xs text-text-subtle sm:table-cell'>
                          {sample}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className='text-xs leading-relaxed text-text-subtle'>
                {verdict}건부터 판정합니다. {value}~{verdict - 1}건은
                참고용으로, 방문 몇 건만 추가돼도 구간이 바뀔 수 있어요.
                <span className='hidden sm:inline'>
                  {' '}
                  막대의 세로선은 {good / 1000}초 기준입니다.
                </span>
              </p>
            </>
          )}
          {!!insufficient.length && (
            <div className='space-y-2 border-t border-line pt-3'>
              <h4 className='text-sm font-bold'>
                표본 부족 · {insufficient.length}개 화면
              </h4>
              <p className='text-xs text-text-subtle'>
                표본이 {value}건 미만이라 속도와 판정을 표시하지 않습니다.
              </p>
              <ul className='grid gap-x-6 gap-y-1.5 text-xs text-text-subtle sm:grid-cols-2 lg:grid-cols-3'>
                {insufficient.map(({ route, summary: s }) => (
                  <li key={route} className='flex justify-between gap-2'>
                    <span className='break-words'>{names[route] ?? route}</span>
                    <span className='shrink-0 tabular-nums'>{s.count}건</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {routes.some((r) => r.route === '/[username]') && (
            <p className='text-xs leading-relaxed text-text-subtle'>
              서재에는 분류 변경 전의 책 달력과 독서 성향 테스트 기록이 포함될
              수 있어요.
            </p>
          )}
        </>
      )}
    </section>
  );
};
