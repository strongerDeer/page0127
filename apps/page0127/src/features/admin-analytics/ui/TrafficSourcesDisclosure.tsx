import { Link2 } from 'lucide-react';

import { AnalyticsDisclosure, AnalyticsMetric } from './AnalyticsDisclosure';
import { ShareBars } from './ShareBars';
import { TrafficSourceTable } from './TrafficSourceTable';

import type { Reports } from '../lib/insights';

export const TrafficSourcesDisclosure = ({
  reports,
}: {
  reports: Pick<Reports, 'sourceMedium' | 'shares'>;
}) => (
  <AnalyticsDisclosure
    id='traffic-sources'
    title='전체 방문 유입 출처'
    icon={<Link2 />}
    summary={
      <AnalyticsMetric
        label='출처·캠페인 조합'
        value={`${reports.sourceMedium.rows.length.toLocaleString('ko-KR')}개`}
      />
    }
  >
    <section className='rounded-lg border border-line p-3 sm:p-4'>
      <h3 className='text-sm font-semibold'>상세 유입 출처·캠페인</h3>
      <p className='mt-1 mb-2 text-xs text-text-subtle'>
        선택 기간 전체 방문의 GA 세션·사용자 기준
      </p>
      <TrafficSourceTable table={reports.sourceMedium} />
    </section>
    <ShareBars
      title='공유 링크로 들어온 방문'
      caption='공유 표시가 붙은 링크로 들어온 세션이에요. 공유한 사람은 기록하지 않고, 링크를 연 앱은 식별되는 경우에만 표시해요.'
      emptyText='이 기간에는 집계된 공유 링크 방문이 없어요.'
      items={reports.shares.rows.map((row) => ({
        key: row.raw.join('|'),
        label: row.labels.join(' · '),
        value: row.values[0],
        display: `${row.values[0]}세션 · ${row.values[1]}명`,
      }))}
    />
  </AnalyticsDisclosure>
);
