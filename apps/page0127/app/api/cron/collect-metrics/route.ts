import { kstToday, kstYesterday } from '@/shared/lib/admin/dateRange';
import { inspectBlogIndex } from '@/shared/lib/metric-snapshots/blogIndex';
import {
  ClarityConfigError,
  fetchClarityDay,
} from '@/shared/lib/metric-snapshots/clarity';
import { saveSnapshot } from '@/shared/lib/metric-snapshots/store';

import { cronAuthResult } from '../../_helpers/cron-auth';
import { errorResponse, successResponse } from '../../_helpers/response';

/**
 * GET /api/cron/collect-metrics
 * 어드민 종합판용 외부 지표를 하루 한 번 모아 admin_metric_snapshots 에 쌓는다.
 *   1) Clarity 하루 숫자(세션·데드 클릭·분노 클릭·빠른 뒤로가기·스크롤 깊이…) — 한도 하루 10번 중 2번
 *   2) 블로그 글 색인 여부(Search Console URL 검사) — 한도 하루 2,000번 중 글 수만큼
 *
 * 왜 화면이 아니라 크론인가:
 *   Clarity 는 최근 1~3일만, 하루 10번만 준다. 어드민을 열 때 부르면 한도에 걸리고 지난날은 사라진다.
 *   그래서 "모으기"는 크론, "보기"는 DB — 수집과 읽기를 나눈다.
 *
 * 왜 15:20 UTC(00:20 KST)인가:
 *   Clarity numOfDays=1 은 "부른 시각부터 24시간 전까지"라, 자정 직후에 부르면 거의 어제 하루가 된다.
 *   15:10 의 랭킹 스냅샷과 10분 띄운다.
 *
 * 두 일은 서로 기다리지 않고 따로 실패한다 — 한쪽이 죽어도 다른 쪽은 저장된다.
 * ⚠️ Vercel Cron 은 GET 으로 부른다. 경로를 바꾸면 vercel.json crons·admin-errors CRON_PATHS 도 같이.
 */
export const dynamic = 'force-dynamic';
// 글이 늘어 색인 검사가 길어져도 끊기지 않게
export const maxDuration = 60;

export async function GET(request: Request) {
  const auth = cronAuthResult(request);
  if (!auth.ok) return errorResponse(auth.message, auth.status);

  const now = new Date();
  const [clarity, index] = await Promise.allSettled([
    (async () => {
      const payload = await fetchClarityDay();
      await saveSnapshot('clarity', kstYesterday(now), payload);
    })(),
    (async () => {
      const payload = await inspectBlogIndex(now);
      await saveSnapshot('blog_index', kstToday(now), payload);
      return payload.failed.length;
    })(),
  ]);

  const describe = (r: PromiseSettledResult<unknown>): string =>
    r.status === 'fulfilled'
      ? 'ok'
      : r.reason instanceof ClarityConfigError
        ? 'skipped(no token)'
        : r.reason instanceof Error
          ? r.reason.message
          : String(r.reason);

  const result = {
    clarity: describe(clarity),
    blogIndex: describe(index),
    indexFailed: index.status === 'fulfilled' ? index.value : null,
  };

  // 토큰이 아직 없는 건 고장이 아니다. 그 밖의 실패는 Sentry 로 가게 500
  const broken =
    (clarity.status === 'rejected' &&
      !(clarity.reason instanceof ClarityConfigError)) ||
    index.status === 'rejected';
  if (broken) {
    return errorResponse(`지표 수집 일부 실패: ${JSON.stringify(result)}`, 500);
  }
  return successResponse(result);
}
