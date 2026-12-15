import { getQualityDashboard } from '@/features/admin-quality/api/getQualityDashboard';
import { buildTrendPayload } from '@/features/admin-quality/lib/metrics';
import { BundlePanel } from '@/features/admin-quality/ui/BundlePanel';
import { CodeHealthPanel } from '@/features/admin-quality/ui/CodeHealthPanel';
import { FieldComparisonTable } from '@/features/admin-quality/ui/FieldComparisonTable';
import { FieldTrendChart } from '@/features/admin-quality/ui/FieldTrendChart';
import { LostAuditsPanel } from '@/features/admin-quality/ui/LostAuditsPanel';
import { QualityGrid } from '@/features/admin-quality/ui/QualityGrid';
import {
  MemberResults,
  QualityOverview,
} from '@/features/admin-quality/ui/QualityOverview';
import { QualityReport } from '@/features/admin-quality/ui/QualityReport';
import { QualityTrend } from '@/features/admin-quality/ui/QualityTrend';
import { RegressionBanner } from '@/features/admin-quality/ui/RegressionBanner';
import { RouteResults } from '@/features/admin-quality/ui/RouteResults';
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
      <QualityOverview record={latest} previous={previous} />
      <RegressionBanner record={latest} previous={previous} />
      <MemberResults checks={latest.memberChecks} />
      <section id='public' className='scroll-mt-24 space-y-4'>
        <h2 className='text-lg font-bold'>공개 화면 · 비로그인 검사</h2>
        <QualityReport md={latest.analysisComment ?? null} />
        <QualityGrid data={trend} />
        <QualityTrend data={trend} />
      </section>
      <section id='field' className='scroll-mt-24 space-y-4'>
        <h2 className='text-lg font-bold'>실사용 지표</h2>
        <FieldComparisonTable record={latest} rum={rum} />
        <RumTrendChart rum={rum} />
        <FieldTrendChart rows={fieldHistory} />
        <RouteResults rum={rum} />
      </section>
      <section id='health' className='scroll-mt-24 space-y-4'>
        <h2 className='text-lg font-bold'>코드와 SEO</h2>
        <CodeHealthPanel record={latest} />
        <SeoPanel record={latest} />
        <BundlePanel record={latest} />
        <LostAuditsPanel record={latest} />
      </section>
    </section>
  );
}
