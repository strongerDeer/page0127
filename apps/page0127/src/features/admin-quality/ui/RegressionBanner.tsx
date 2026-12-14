import { detectEnvironmentChanges } from '@repo/quality/environment';
import { pageLabel } from '@repo/quality/pages';

import type { QualityRecord } from '@repo/quality/types';

type Props = {
  record: QualityRecord;
  // 직전 측정. 측정 환경(Chrome·Lighthouse)이 바뀌었는지 비교하는 데만 쓴다.
  previous?: QualityRecord;
};

export const RegressionBanner = ({ record, previous }: Props) => {
  const regressions = record.regressions ?? [];
  const held = record.suppressedRegressions ?? [];
  if (!regressions.length && !held.length) return null;
  const envChanges = previous ? detectEnvironmentChanges(previous, record) : [];
  return (
    <section className='space-y-2 rounded-xl border border-line bg-card p-4 text-sm'>
      {regressions.length > 0 && (
        <details open={regressions.length <= 3}>
          <summary className='cursor-pointer font-semibold text-red-700'>
            회귀 {regressions.length}건 감지
          </summary>
          <ul className='mt-2 divide-y divide-line-soft'>
            {regressions.map((r, i) => (
              <li key={i} className='py-2'>
                {r.page
                  ? r.detail.replace(r.page, pageLabel(r.page))
                  : r.detail}
              </li>
            ))}
          </ul>
        </details>
      )}
      {held.length > 0 && (
        <details>
          <summary className='cursor-pointer font-medium text-text-body'>
            판정 보류 {held.length}건
          </summary>
          <ul className='mt-2 divide-y divide-line-soft'>
            {held.map((r, i) => (
              <li key={i} className='py-2'>
                {r.page
                  ? r.detail.replace(r.page, pageLabel(r.page))
                  : r.detail}
              </li>
            ))}
          </ul>
        </details>
      )}
      {envChanges.length > 0 && (
        <p className='text-xs leading-relaxed text-text-subtle'>
          측정 환경이 바뀌었어요 ({envChanges.join(' · ')}). 점수와 로딩 시간에
          영향을 줄 수 있습니다.
        </p>
      )}
    </section>
  );
};
