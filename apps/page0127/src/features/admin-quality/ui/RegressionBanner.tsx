import { detectEnvironmentChanges } from '@repo/quality/environment';
import { pageLabel } from '@repo/quality/pages';

import { QualityHelp } from './QualityHelp';

import type { QualityRecord, RegressionRecord } from '@repo/quality/types';

type Props = {
  record: QualityRecord;
  // 직전 측정. 측정 환경(Chrome·Lighthouse)이 바뀌었는지 비교하는 데만 쓴다.
  previous?: QualityRecord;
};

const CpuHolds = ({ items }: { items: RegressionRecord[] }) => {
  const groups = new Map<string, string[]>();
  let scores = 0;
  for (const r of items) {
    const device = r.formFactor === 'desktop' ? '데스크톱' : '모바일';
    const key = `${device} · ${r.runnerCpuChange}`;
    const entries = groups.get(key) ?? [];
    const name = r.page ? pageLabel(r.page) : '';
    const score = r.metric === 'performance';
    if (score) scores++;
    entries.push(
      `${name} ${score ? '' : 'TBT '}${r.prev}→${r.curr}${score ? '점' : 'ms'}`
    );
    groups.set(key, entries);
  }
  const summary = [
    scores > 0 && `점수 하락 ${scores}건`,
    items.length > scores && `TBT 증가 ${items.length - scores}건`,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className='space-y-2'>
      <div className='flex items-center gap-1'>
        <h2 className='font-bold text-amber-800'>
          러너 CPU 차이로 판정 보류 · {summary}
        </h2>
        <QualityHelp label='러너 CPU 차이로 판정 보류'>
          측정 컴퓨터의 성능이 달라져서 비슷한 조건에서 다시 확인해야 합니다.
        </QualityHelp>
      </div>
      {Array.from(groups, ([key, entries]) => (
        <div key={key}>
          <strong>{key}</strong>
          <p className='mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-subtle'>
            {entries.map((entry) => (
              <span key={entry}>{entry}</span>
            ))}
          </p>
        </div>
      ))}
    </div>
  );
};

export const RegressionBanner = ({ record, previous }: Props) => {
  const regressions = record.regressions ?? [];
  const allHeld = record.suppressedRegressions ?? [];
  if (!regressions.length && !allHeld.length) return null;
  const cpuHeld = allHeld.filter((r) => r.runnerCpuChange);
  const held = allHeld.filter((r) => !r.runnerCpuChange);
  const envChanges = previous
    ? detectEnvironmentChanges(previous, record).filter(
        (change) => !cpuHeld.some((r) => r.runnerCpuChange === change)
      )
    : [];
  return (
    <section className='space-y-2 border-l-2 border-line pl-4 text-sm'>
      {regressions.length > 0 && (
        <>
          <h2 className='font-bold text-red-700'>
            먼저 확인하세요 · 회귀 {regressions.length}건 감지
          </h2>
          <ul className='divide-y divide-line-soft'>
            {regressions.map((r, i) => (
              <li key={i} className='py-1'>
                {r.metric === 'lcp' &&
                r.page &&
                Number.isFinite(r.prev) &&
                Number.isFinite(r.curr) ? (
                  <>
                    <strong>{pageLabel(r.page)}</strong> ·{' '}
                    {r.formFactor === 'desktop' ? '데스크톱' : '모바일'} 주요
                    콘텐츠 표시(LCP)가{' '}
                    <strong className='text-red-700'>
                      {((r.curr - r.prev) / 1000).toFixed(2)}초 느려졌어요
                    </strong>
                    <p className='mt-1 text-xs text-text-subtle'>
                      {(r.prev / 1000).toFixed(2)}초 →{' '}
                      {(r.curr / 1000).toFixed(2)}초 ·{' '}
                      {r.detail.includes('실제 스로틀')
                        ? '브라우저 속도 제한 측정'
                        : 'Lighthouse 측정'}
                    </p>
                    <details className='mt-1 text-xs text-text-subtle'>
                      <summary className='cursor-pointer'>판정 근거</summary>
                      {r.detail.replace(r.page, pageLabel(r.page))}
                    </details>
                  </>
                ) : (
                  <strong>
                    {r.page
                      ? r.detail.replace(r.page, pageLabel(r.page))
                      : r.detail}
                  </strong>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {cpuHeld.length > 0 && <CpuHolds items={cpuHeld} />}
      {held.length > 0 && (
        <details>
          <summary className='cursor-pointer font-bold text-text-body'>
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
