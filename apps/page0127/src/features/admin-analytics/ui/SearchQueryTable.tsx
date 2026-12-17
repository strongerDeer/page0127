import { formatMetric } from '../lib/ga4Reports';

import type { SearchQueryRow } from '../api/getSearchQueries';

const LOW_IMPRESSION_THRESHOLD = 5;

type SearchQueryTableProps = {
  rows: SearchQueryRow[];
  showLowImpressionLabel?: boolean;
};

export const SearchQueryTable = ({
  rows,
  showLowImpressionLabel = false,
}: SearchQueryTableProps) => (
  <div className='rounded-lg border border-line p-3 sm:p-4'>
    <h3 className='text-sm font-medium'>검색어별 노출 위치</h3>
    <p className='mb-2 mt-1 text-xs text-text-subtle'>
      평균 순위 10개당 1페이지로 환산한 예상 위치예요. 실제 검색 화면은 달라질
      수 있어요.
      {showLowImpressionLabel && (
        <>
          {' '}
          선택한 기간에 {LOW_IMPRESSION_THRESHOLD}회 미만 노출된 검색어는 ‘표본
          부족’으로 표시해요.
        </>
      )}
    </p>
    {rows.length === 0 ? (
      <p className='text-xs text-text-subtle'>
        이 기간의 검색어 기록이 없어요.
      </p>
    ) : (
      <table
        className={`w-full table-fixed text-xs${showLowImpressionLabel ? ' wrap-anywhere' : ''}`}
      >
        <thead>
          <tr className='border-b border-line text-left text-text-subtle'>
            <th scope='col' className='py-2 font-normal'>
              검색어
            </th>
            <th
              scope='col'
              className={
                showLowImpressionLabel
                  ? 'w-20 py-2 text-right font-normal min-[360px]:w-[6.75rem] sm:w-40 md:max-lg:w-24'
                  : 'w-[6.75rem] py-2 text-right font-normal sm:w-40'
              }
            >
              예상 위치·순위
            </th>
            <th scope='col' className='w-8 py-2 text-right font-normal sm:w-16'>
              노출
            </th>
            <th scope='col' className='w-8 py-2 text-right font-normal sm:w-16'>
              클릭
            </th>
            <th
              scope='col'
              className='hidden w-20 py-2 text-right font-normal sm:table-cell'
            >
              클릭률
            </th>
          </tr>
        </thead>
        <tbody className='divide-y divide-line'>
          {[...rows]
            .sort(
              (a, b) => b.clicks - a.clicks || b.impressions - a.impressions
            )
            .map((r) => {
              const hasLowImpressions =
                showLowImpressionLabel &&
                r.impressions > 0 &&
                r.impressions < LOW_IMPRESSION_THRESHOLD;
              const page =
                r.impressions > 0 &&
                Number.isFinite(r.position) &&
                r.position > 0
                  ? Math.ceil(r.position / 10)
                  : null;
              const color =
                page === 1
                  ? 'bg-emerald-100 text-emerald-900'
                  : page === 2
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-line/60 text-text-body';
              return (
                <tr key={r.query}>
                  <th
                    scope='row'
                    className='py-2 pr-2 text-left font-medium wrap-anywhere'
                  >
                    {r.query}
                  </th>
                  <td className='py-2 text-right tabular-nums'>
                    {page === null ? (
                      '—'
                    ) : (
                      <span
                        className={`inline-flex items-baseline gap-1 ${
                          showLowImpressionLabel
                            ? 'max-w-full flex-wrap justify-end'
                            : 'whitespace-nowrap'
                        } sm:gap-2`}
                      >
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 font-medium ${color}`}
                        >
                          약 {page}페이지
                        </span>
                        <span className='text-[11px] text-text-subtle'>
                          <span className='sr-only sm:not-sr-only'>평균 </span>
                          {r.position.toFixed(1)}위
                        </span>
                      </span>
                    )}
                    {hasLowImpressions && (
                      <span className='mt-0.5 block text-[10px] leading-tight text-text-subtle'>
                        표본 부족
                      </span>
                    )}
                  </td>
                  <td className='py-2 text-right tabular-nums'>
                    {formatMetric(r.impressions, 'int')}
                  </td>
                  <td className='py-2 text-right tabular-nums'>
                    {formatMetric(r.clicks, 'int')}
                    <span className='block text-[10px] text-text-subtle sm:hidden'>
                      {formatMetric(r.ctr, 'percent')}
                    </span>
                  </td>
                  <td className='hidden py-2 text-right tabular-nums sm:table-cell'>
                    {formatMetric(r.ctr, 'percent')}
                  </td>
                </tr>
              );
            })}
        </tbody>
      </table>
    )}
  </div>
);
