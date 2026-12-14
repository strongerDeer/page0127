import { getQualityDashboard } from '@/features/admin-quality/api/getQualityDashboard';
import { buildTrendPayload } from '@/features/admin-quality/lib/metrics';
import { BundlePanel } from '@/features/admin-quality/ui/BundlePanel';
import { CodeHealthPanel } from '@/features/admin-quality/ui/CodeHealthPanel';
import { FieldComparisonTable } from '@/features/admin-quality/ui/FieldComparisonTable';
import { FieldTrendChart } from '@/features/admin-quality/ui/FieldTrendChart';
import { LostAuditsPanel } from '@/features/admin-quality/ui/LostAuditsPanel';
import { QualityGrid } from '@/features/admin-quality/ui/QualityGrid';
import { QualityReport } from '@/features/admin-quality/ui/QualityReport';
import { QualityTrend } from '@/features/admin-quality/ui/QualityTrend';
import { RegressionBanner } from '@/features/admin-quality/ui/RegressionBanner';
import { RumTrendChart } from '@/features/admin-quality/ui/RumTrendChart';
import { SeoPanel } from '@/features/admin-quality/ui/SeoPanel';

export default async function AdminQualityPage() {
  const { latest, previous, records, fieldHistory, rum } =
    await getQualityDashboard();

  if (!latest) {
    return (
      <section>
        <h1 className='mb-4 text-base font-medium'>품질</h1>
        <p className='text-sm text-text-subtle'>
          아직 측정 데이터가 없습니다. 품질 워크플로우가 처음 실행되면
          표시됩니다.
        </p>
      </section>
    );
  }

  const trend = buildTrendPayload(records);

  return (
    <section className='space-y-6'>
      <div className='flex items-baseline justify-between'>
        <h1 className='text-base font-medium'>품질</h1>
        <span className='text-xs text-text-subtle'>
          측정{' '}
          {new Date(latest.timestamp).toLocaleString('ko-KR', {
            timeZone: 'Asia/Seoul',
          })}{' '}
          · {latest.gitRef}
        </span>
      </div>

      <RegressionBanner record={latest} previous={previous} />

      {/* 리포트는 이 페이지의 결론이라 맨 위에 둔다 — 아래 표·차트는 그 근거다.
          맨 끝에 있을 땐 할 일까지 스크롤을 다 내려야 했다 */}
      <QualityReport
        md={latest.analysisComment ?? null}
        regressionCount={latest.regressions?.length}
      />

      {/* 확정안: 한눈에 그리드 → 추세 자세히 */}
      <QualityGrid data={trend} />
      <QualityTrend data={trend} />

      {/* 실사용자 지표 — 자체 RUM / CrUX / 랩을 한 표에서 출처별로 대조한다.
          (QualitySummary의 CrUX 칩을 대체한다 — 같은 값을 세 출처와 함께 보여준다) */}
      <FieldComparisonTable record={latest} rum={rum} />
      {/* 두 추세는 창 길이가 달라 별도 차트다 — 자체 RUM은 그날 방문만, CrUX는 28일 이동창 */}
      <RumTrendChart rum={rum} />
      <FieldTrendChart rows={fieldHistory} />

      {/* 그 외 점검 */}
      <SeoPanel record={latest} />
      <BundlePanel record={latest} />
      <LostAuditsPanel record={latest} />
      <CodeHealthPanel record={latest} />
    </section>
  );
}
