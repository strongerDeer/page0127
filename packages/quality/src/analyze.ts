import { DESKTOP_REGRESSION, REGRESSION } from './config.ts';
import { ROOM_PAGES } from './pages.ts';
import type {
  FormFactor,
  PageMetrics,
  QualityRecord,
  RegressionRecord,
} from './types.ts';
import {
  compareRunnerCpu,
  detectCpuChange,
  detectEnvironmentChanges,
} from './environment.ts';

// 'unmeasured' = 직전 또는 이번 값이 0(측정 실패)이라 비교할 수 없음.
export type TrendLabel = 'improving' | 'degrading' | 'flat' | 'unmeasured';

// 저장 스키마(RegressionRecord)와 동일. formFactor 없으면 'mobile'(번들 등 폼팩터 무관 지표).
export type Regression = RegressionRecord;

export type Analysis = {
  isBaseline: boolean;
  current: QualityRecord;
  // 직전 레코드와 gitRef가 같은 경우(=같은 배포본 재측정). 코드가 동일하므로
  // 어떤 지표 변동도 코드 회귀일 수 없다 → regressions를 비우고 관찰용으로만 남긴다.
  sameDeployment: boolean;
  trend: { performance: TrendLabel; bundle: TrendLabel; weight: TrendLabel };
  regressions: Regression[];
  // 회귀로 잡혔을 변동을 관찰용으로 보존(노이즈, 코드 회귀 아님).
  // - sameDeployment: 전부
  // - runnerCpuChange: 느린 러너의 점수 하락 또는 모바일 TBT 변동
  suppressedRegressions: Regression[];
  // 모바일 기본 묶음의 러너 CPU 성능지수가 직전과 15% 이상 다름(예: '러너 성능지수 3011→2466(-18%)'). 없으면 null.
  cpuChange: string | null;
  // 직전 측정과 달라진 측정 환경(예: 'Chrome 153→154'). 비어 있으면 같거나 비교 불가.
  // 회귀를 지우지는 않는다 — 코드도 같이 바뀌었을 수 있다. 해석할 때 먼저 짚게 한다.
  environmentChanges: string[];
};

// 브라우저 쪽(어드민 화면)에서도 쓰려고 런타임 의존성 없는 파일로 뺐다.
export { detectEnvironmentChanges };

// 폼팩터별 회귀 임계. 데스크탑은 CPU 스로틀이 없어 표본이 훨씬 안정적이므로
// LCP/TBT 최소 회귀폭을 좁게 잡는다(모바일 임계를 쓰면 실제 악화를 놓친다).
const thresholdsFor = (formFactor: FormFactor) =>
  formFactor === 'desktop'
    ? { ...REGRESSION, ...DESKTOP_REGRESSION }
    : REGRESSION;

// 추세 평균은 **두 측정에 모두 있는 페이지**로만 낸다. 측정 페이지를 넣거나 빼면
// 평균의 모집단이 바뀌어, 코드 변화 없이도 '개선/악화'로 잡히기 때문이다.
const pagesIn = (r: QualityRecord, names?: Set<string>): PageMetrics[] =>
  names ? r.pages.filter((p) => names.has(p.name)) : r.pages;

export const commonPageNames = (
  a: QualityRecord,
  b: QualityRecord
): Set<string> => {
  const inB = new Set(b.pages.map((p) => p.name));
  return new Set(a.pages.map((p) => p.name).filter((n) => inB.has(n)));
};

const avgPerformance = (r: QualityRecord, names?: Set<string>): number => {
  const pages = pagesIn(r, names);
  if (pages.length === 0) return 0;
  return pages.reduce((s, p) => s + p.lighthouse.performance, 0) / pages.length;
};

// 페이지 평균 총 전송 바이트(KB). 노이즈가 적어 추세 판단의 1순위.
const avgTotalKb = (r: QualityRecord, names?: Set<string>): number => {
  const vals = pagesIn(r, names)
    .map((p) => p.weight?.totalKb ?? 0)
    .filter((v) => v > 0);
  if (vals.length === 0) return 0;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
};

const labelTrend = (
  prev: number,
  curr: number,
  betterWhenHigher: boolean
): TrendLabel => {
  // 세 추세(성능 평균·번들·평균 전송량) 모두 0 은 "측정 실패"의 표시다 — 실제 0 일 수 없다.
  // 이걸 걸러내지 않으면 0→724KB 가 '악화'로 잡힌다(2026-10-01, 빌드 경로 버그로
  // 번들이 0 으로 기록돼 오다 고쳐진 첫 측정에서 리포트가 "JS 가 늘었다"고 오판했다).
  if (prev <= 0 || curr <= 0) return 'unmeasured';
  const delta = curr - prev;
  if (Math.abs(delta) < 0.5) return 'flat';
  const improved = betterWhenHigher ? delta > 0 : delta < 0;
  return improved ? 'improving' : 'degrading';
};

// 분할 측정은 화면마다 러너가 다를 수 있다. 화면별 기록이 전혀 없는
// 구버전 모바일 측정에만 레코드 대표값을 사용한다.
const runnerIndex = (record: QualityRecord, r: Regression): number => {
  const desktop = r.formFactor === 'desktop';
  const pages = desktop ? (record.desktopPages ?? []) : record.pages;
  const index = pages.find((p) => p.name === r.page)?.benchmarkIndex;
  if (index != null) return index;
  if (desktop || pages.some((p) => p.benchmarkIndex != null)) return 0;
  return record.environment?.benchmarkIndex ?? 0;
};

const cpuHoldReason = (
  prev: QualityRecord,
  current: QualityRecord,
  r: Regression
): string | null => {
  const mobileTbt = r.metric === 'tbt' && r.formFactor !== 'desktop';
  if (r.metric !== 'performance' && !mobileTbt) return null;
  const before = runnerIndex(prev, r);
  const after = runnerIndex(current, r);
  // 더 빠른 CPU로는 점수 하락을 설명할 수 없다. 모바일 TBT는 기존 양방향 기준 유지.
  if (r.metric === 'performance' && after >= before) return null;
  return compareRunnerCpu(before, after);
};

// 같은 폼팩터끼리만 비교한다. 모바일 LCP와 데스크탑 LCP를 맞대면
// 스로틀 차이만으로 매번 거대한 '개선'이 잡혀 무의미하다.
const detectPageRegressions = (
  prevPages: PageMetrics[],
  currPages: PageMetrics[],
  formFactor: FormFactor
): Regression[] => {
  const t = thresholdsFor(formFactor);
  const tag = formFactor === 'desktop' ? '[desktop] ' : '';
  const regressions: Regression[] = [];

  for (const page of currPages) {
    const prevPage = prevPages.find((p) => p.name === page.name);
    if (
      prevPage &&
      prevPage.lighthouse.performance - page.lighthouse.performance >=
        t.performanceDrop
    ) {
      regressions.push({
        metric: 'performance',
        page: page.name,
        formFactor,
        prev: prevPage.lighthouse.performance,
        curr: page.lighthouse.performance,
        detail: `${tag}${page.name} Performance ${prevPage.lighthouse.performance}→${page.lighthouse.performance}`,
      });
    }
    // LCP 회귀는 "절대값 > 2500"이 아니라 "직전 대비 노이즈 밴드를 넘는 악화"일 때만.
    // 느린4G LCP는 표본마다 수십 초 출렁이므로(lcpSpreadMs), 그 흔들림보다
    // 크게 나빠졌을 때만 진짜 회귀로 본다. 이게 허위경보(매주 LCP 4건)의 해소책.
    //
    // 두 레코드 모두 실제 스로틀 LCP(realLcp)가 있으면 그걸로 본다 — 시뮬레이션은
    // 스트리밍 페이지에서 크게 부풀고 회차마다 4초↔8초로 흔들린다(2026-11-16 분석).
    if (prevPage?.realLcp != null && page.realLcp != null) {
      const delta = page.realLcp - prevPage.realLcp;
      if (delta > t.realLcpMinRegressionMs) {
        regressions.push({
          metric: 'lcp',
          page: page.name,
          formFactor,
          prev: prevPage.realLcp,
          curr: page.realLcp,
          detail: `${tag}${page.name} LCP(실제 스로틀) ${prevPage.realLcp}→${page.realLcp}ms (+${delta}ms, 최소 회귀폭 ${t.realLcpMinRegressionMs}ms 초과)`,
        });
      }
    } else if (prevPage) {
      const noiseBand = Math.max(page.lcpSpreadMs ?? 0, t.lcpMinRegressionMs);
      const lcpDelta = page.cwv.lcp - prevPage.cwv.lcp;
      if (lcpDelta > noiseBand) {
        regressions.push({
          metric: 'lcp',
          page: page.name,
          formFactor,
          prev: prevPage.cwv.lcp,
          curr: page.cwv.lcp,
          detail: `${tag}${page.name} LCP ${prevPage.cwv.lcp}→${page.cwv.lcp}ms (+${lcpDelta}ms, 노이즈 밴드 ±${Math.round(noiseBand)}ms 초과)`,
        });
      }
    }

    // 총 전송 바이트 회귀(안정 지표) — 이미지/스크립트 증가를 노이즈 없이 포착.
    if (prevPage?.weight?.totalKb && page.weight?.totalKb) {
      const ratio =
        (page.weight.totalKb - prevPage.weight.totalKb) /
        prevPage.weight.totalKb;
      if (ratio >= t.weightIncreaseRatio) {
        const imgDelta =
          (page.weight.imageKb ?? 0) - (prevPage.weight.imageKb ?? 0);
        regressions.push({
          metric: 'weight',
          page: page.name,
          formFactor,
          prev: prevPage.weight.totalKb,
          curr: page.weight.totalKb,
          detail: `${tag}${page.name} 전송 바이트 ${prevPage.weight.totalKb}→${page.weight.totalKb}KB (+${Math.round(ratio * 100)}%, 이미지 ${imgDelta >= 0 ? '+' : ''}${imgDelta}KB)`,
        });
      }
    }
    if (page.cwv.cls > t.clsMax) {
      regressions.push({
        metric: 'cls',
        page: page.name,
        formFactor,
        prev: prevPage?.cwv.cls ?? 0,
        curr: page.cwv.cls,
        detail: `${tag}${page.name} CLS ${page.cwv.cls} > ${t.clsMax}`,
      });
    }
    // TBT 회귀도 LCP와 동일하게 노이즈 밴드 기반. tbt 는 느린4G CPU 스로틀에서
    // 표본마다 출렁이므로(tbtSpreadMs) 절대 임계 단순비교는 허위경보를 낳는다.
    // (예: 121→213 은 같은 노이즈 분포의 표본이 우연히 200 을 넘은 것일 뿐.)
    // 절대값이 임계를 넘고 + 직전 대비 흔들림 폭을 넘는 악화일 때만 진짜 회귀.
    if (prevPage) {
      const tbtNoiseBand = Math.max(
        page.tbtSpreadMs ?? 0,
        t.tbtMinRegressionMs
      );
      const tbtDelta = page.cwv.tbt - prevPage.cwv.tbt;
      if (page.cwv.tbt > t.tbtMaxMs && tbtDelta > tbtNoiseBand) {
        regressions.push({
          metric: 'tbt',
          page: page.name,
          formFactor,
          prev: prevPage.cwv.tbt,
          curr: page.cwv.tbt,
          detail: `${tag}${page.name} TBT ${prevPage.cwv.tbt}→${page.cwv.tbt}ms (+${tbtDelta}ms, 임계 ${t.tbtMaxMs}ms·노이즈 밴드 ±${Math.round(tbtNoiseBand)}ms 초과)`,
        });
      }
    }
  }
  return regressions;
};

export const analyze = (history: QualityRecord[]): Analysis => {
  if (history.length === 0) {
    throw new Error('analyze: 빈 history는 분석할 수 없습니다');
  }
  const current = history[history.length - 1];
  if (history.length < 2) {
    return {
      isBaseline: true,
      current,
      sameDeployment: false,
      trend: { performance: 'flat', bundle: 'flat', weight: 'flat' },
      regressions: [],
      suppressedRegressions: [],
      cpuChange: null,
      environmentChanges: [],
    };
  }

  const prev = history[history.length - 2];
  const regressions: Regression[] = [
    ...detectPageRegressions(prev.pages, current.pages, 'mobile'),
  ];
  for (const room of ROOM_PAGES) {
    for (const formFactor of ['mobile', 'desktop'] as const) {
      const match = (row: NonNullable<QualityRecord['memberChecks']>[number]) =>
        row.name === room.name && row.formFactor === formFactor;
      const before = prev.memberChecks?.find(match);
      const after = current.memberChecks?.find(match);
      if (
        before?.readyMs === undefined ||
        after?.readyMs === undefined ||
        !before.roomImages ||
        !after.roomImages
      )
        continue;
      const device = formFactor === 'mobile' ? '모바일' : '데스크톱';
      const compare = (
        metric: RegressionRecord['metric'],
        label: string,
        prev: number,
        curr: number,
        minimum: number,
        ratio = 0
      ) => {
        if (curr - prev < Math.max(minimum, prev * ratio)) return;
        regressions.push({
          metric,
          page: room.name,
          formFactor,
          prev,
          curr,
          detail: `${room.name} · ${device} ${label} ${prev} → ${curr}`,
        });
      };
      compare(
        'room-ready',
        '첫 책장(ms)',
        before.readyMs,
        after.readyMs,
        500,
        0.3
      );
      // 끝나지 않은 요청은 부분 바이트만 보이므로 전송량 회귀를 판정하지 않는다.
      if (
        !before.roomImages.pending &&
        !after.roomImages.pending &&
        !before.roomImages.failed &&
        !after.roomImages.failed
      )
        compare(
          'room-images',
          '이미지(KB)',
          before.roomImages.transferKb,
          after.roomImages.transferKb,
          25,
          REGRESSION.weightIncreaseRatio
        );
      compare(
        'room-image-failures',
        '이미지 실패(건)',
        before.roomImages.failed,
        after.roomImages.failed,
        1
      );
    }
  }

  // 데스크탑은 2026-07-09부터 수집 → 직전 레코드에 없으면 비교 대상이 없다.
  // 첫 데스크탑 측정을 회귀로 오인하지 않도록 조용히 건너뛴다(baseline 역할).
  if (prev.desktopPages?.length && current.desktopPages?.length) {
    regressions.push(
      ...detectPageRegressions(
        prev.desktopPages,
        current.desktopPages,
        'desktop'
      )
    );
  }

  // 첫 로드 JS 를 재는 기준이 바뀐 주(2026-12-07 압축 전→gzip)는 비교하지 않는다 —
  // 562→약 290KB 가 "개선"으로, 반대로 바뀌면 "회귀"로 잘못 잡힌다.
  const sameBundleBasis = prev.bundle.basis === current.bundle.basis;

  if (sameBundleBasis && prev.bundle.totalFirstLoadKb > 0) {
    const ratio =
      (current.bundle.totalFirstLoadKb - prev.bundle.totalFirstLoadKb) /
      prev.bundle.totalFirstLoadKb;
    if (ratio >= REGRESSION.bundleIncreaseRatio) {
      regressions.push({
        metric: 'bundle',
        prev: prev.bundle.totalFirstLoadKb,
        curr: current.bundle.totalFirstLoadKb,
        detail: `번들 ${prev.bundle.totalFirstLoadKb}KB→${current.bundle.totalFirstLoadKb}KB (+${Math.round(ratio * 100)}%)`,
      });
    }
  }

  // gitRef가 직전과 동일하면 같은 배포본을 재측정한 것 → 코드 변화가 없으므로
  // 모든 지표 변동은 랩 노이즈(perf/lcp/tbt)나 라이브 콘텐츠 변동(weight/cls)일 뿐
  // 코드 회귀가 아니다. 회귀로 단정하지 않고 관찰용(suppressedRegressions)으로만 남긴다.
  // ('unknown'은 git ref 해석 실패 sentinel이라 동일 판정에서 제외 → 회귀 감지 유지.)
  const sameDeployment =
    current.gitRef === prev.gitRef && current.gitRef !== 'unknown';
  const common = commonPageNames(prev, current);

  const confirmed: Regression[] = [];
  const suppressedRegressions: Regression[] = [];
  for (const r of regressions) {
    if (sameDeployment) {
      suppressedRegressions.push(r);
      continue;
    }
    const runnerCpuChange = cpuHoldReason(prev, current, r);
    if (runnerCpuChange) suppressedRegressions.push({ ...r, runnerCpuChange });
    else confirmed.push(r);
  }

  return {
    isBaseline: false,
    current,
    sameDeployment,
    trend: {
      performance: labelTrend(
        avgPerformance(prev, common),
        avgPerformance(current, common),
        true
      ),
      bundle: sameBundleBasis
        ? labelTrend(
            prev.bundle.totalFirstLoadKb,
            current.bundle.totalFirstLoadKb,
            false
          )
        : 'unmeasured',
      weight: labelTrend(
        avgTotalKb(prev, common),
        avgTotalKb(current, common),
        false
      ),
    },
    regressions: confirmed,
    suppressedRegressions,
    cpuChange: detectCpuChange(prev, current),
    environmentChanges: detectEnvironmentChanges(prev, current),
  };
};
