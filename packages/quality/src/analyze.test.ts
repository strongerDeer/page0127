import { describe, expect, it } from 'vitest';

import { analyze } from './analyze';
import type { QualityRecord } from './types';

const base: QualityRecord = {
  timestamp: '2026-05-19T09:00:00Z',
  app: 'shop',
  env: 'production',
  targetUrl: 'https://shop.novera.town',
  gitRef: 'old',
  pages: [
    { name: 'home', url: 'https://shop.novera.town/ko',
      lighthouse: { performance: 90, accessibility: 90, bestPractices: 90, seo: 100 },
      cwv: { lcp: 2000, cls: 0.05, tbt: 150, fcp: 1000, si: 2000 },
      weight: { totalKb: 1000, imageKb: 400, scriptKb: 300 }, samples: 3, lcpSpreadMs: 300 },
  ],
  bundle: { totalFirstLoadKb: 200, routes: [{ route: '/', firstLoadKb: 200 }] },
  buildTimeSec: 40,
  seo: { hreflangValid: true, canonicalValid: true, sitemapOk: true, robotsOk: true, jsonLdPresent: true, brokenLinks: 0 },
  runtime: { consoleErrors: 0, consoleWarnings: 0, failedRequests: 0, hydrationWarnings: 0 },
  codeHealth: { tscErrors: 0, eslintErrors: 0, eslintWarnings: 0, todoFixme: 0 },
};

// 회귀 감지는 "새 배포본(gitRef 변경) vs 직전"이 정상 시나리오다.
// 같은 gitRef면 코드 무변경 → 회귀 단정 금지(별도 describe에서 검증).
const nextDeploy = (): QualityRecord => {
  const curr = structuredClone(base);
  curr.gitRef = 'new';
  return curr;
};

describe('analyze', () => {
  it('자라는 서재는 같은 화면과 기기의 두 측정이 있을 때만 비교한다', () => {
    const previous = structuredClone(base);
    previous.memberChecks = [{
      name: 'room-public', formFactor: 'mobile', samples: 3, readyMs: 1000,
      roomImages: { transferKb: 80, failed: 0, pending: 0 },
    }];
    const current = nextDeploy();
    current.memberChecks = [
      {
        name: 'room-public', formFactor: 'mobile', samples: 3, readyMs: 1600,
        roomImages: { transferKb: 130, failed: 1, pending: 0 },
      },
      {
        name: 'room-public', formFactor: 'desktop', samples: 3, readyMs: 3000,
        roomImages: { transferKb: 500, failed: 2, pending: 0 },
      },
      {
        name: 'room-owner', formFactor: 'mobile', samples: 3, readyMs: 5000,
        roomImages: { transferKb: 900, failed: 3, pending: 0 },
      },
    ];
    expect(analyze([previous, current]).regressions.map((r) => r.metric))
      .toEqual(['room-ready', 'room-image-failures']);
    current.memberChecks[0].roomImages!.failed = 0;
    expect(analyze([previous, current]).regressions.map((r) => r.metric))
      .toEqual(['room-ready', 'room-images']);
    expect(analyze([base, current]).regressions).toEqual([]);
  });
  it('직전 대비 Performance 8점 이상 하락을 회귀로 잡는다', () => {
    const curr = nextDeploy();
    curr.pages[0].lighthouse.performance = 80; // -10 (임계 8 초과)
    const result = analyze([base, curr]);
    expect(result.regressions.some((r) => r.metric === 'performance' && r.page === 'home')).toBe(true);
  });

  it('Performance가 8점 미만 하락이면 회귀로 잡지 않는다(노이즈)', () => {
    const curr = nextDeploy();
    curr.pages[0].lighthouse.performance = 84; // -6 (임계 8 미만)
    const result = analyze([base, curr]);
    expect(result.regressions.some((r) => r.metric === 'performance')).toBe(false);
  });

  it('번들 10% 이상 증가를 회귀로 잡는다', () => {
    const curr = nextDeploy();
    curr.bundle.totalFirstLoadKb = 230; // +15%
    const result = analyze([base, curr]);
    expect(result.regressions.some((r) => r.metric === 'bundle')).toBe(true);
  });

  it('LCP가 노이즈 밴드를 넘게 직전 대비 악화되면 회귀로 잡는다', () => {
    const curr = nextDeploy();
    curr.pages[0].cwv.lcp = 4500; // +2500ms > 밴드(max(spread 300, 1500))
    curr.pages[0].lcpSpreadMs = 300;
    const result = analyze([base, curr]);
    expect(result.regressions.some((r) => r.metric === 'lcp' && r.page === 'home')).toBe(true);
  });

  it('LCP가 노이즈 밴드 안에서 출렁이면 회귀로 잡지 않는다(허위경보 방지)', () => {
    const curr = nextDeploy();
    curr.pages[0].cwv.lcp = 30000; // 절대값은 크지만
    curr.pages[0].lcpSpreadMs = 40000; // 표본 흔들림이 그보다 커서 신뢰 불가
    const result = analyze([base, curr]);
    expect(result.regressions.some((r) => r.metric === 'lcp')).toBe(false);
  });

  it('총 전송 바이트 15% 이상 증가를 회귀로 잡는다(안정 지표)', () => {
    const curr = nextDeploy();
    curr.pages[0].weight!.totalKb = 1200; // +20%
    curr.pages[0].weight!.imageKb = 600; // 이미지가 주범
    const result = analyze([base, curr]);
    expect(result.regressions.some((r) => r.metric === 'weight' && r.page === 'home')).toBe(true);
  });

  it('이미지가 줄면 trend.weight는 improving이다', () => {
    const curr = nextDeploy();
    curr.pages[0].weight!.totalKb = 600; // 1000→600 감소
    curr.pages[0].weight!.imageKb = 100;
    expect(analyze([base, curr]).trend.weight).toBe('improving');
  });

  it('측정 페이지가 새로 늘어도 추세는 두 측정에 다 있는 페이지로만 본다', () => {
    const curr = nextDeploy();
    // 점수 낮고 무거운 새 페이지 추가 — 평균에 섞이면 성능·전송량 모두 '악화'로 잡힌다
    curr.pages.push({
      ...structuredClone(base.pages[0]),
      name: 'bookinfo',
      lighthouse: { performance: 40, accessibility: 90, bestPractices: 90, seo: 100 },
      weight: { totalKb: 3000, imageKb: 2000, scriptKb: 300 },
    });
    const result = analyze([base, curr]);
    expect(result.trend.performance).toBe('flat');
    expect(result.trend.weight).toBe('flat');
    expect(result.regressions).toHaveLength(0);
  });

  it('변화 없으면 회귀가 없고 추세는 flat이다', () => {
    const curr = nextDeploy();
    const result = analyze([base, curr]);
    expect(result.regressions).toHaveLength(0);
    expect(result.trend.performance).toBe('flat');
  });

  it('레코드가 1건이면 회귀 없이 baseline을 반환한다', () => {
    const result = analyze([base]);
    expect(result.regressions).toHaveLength(0);
    expect(result.isBaseline).toBe(true);
  });

  it('빈 history면 throw 한다', () => {
    expect(() => analyze([])).toThrow();
  });

  it('번들 증가 시 trend.bundle은 degrading이다', () => {
    const curr = nextDeploy();
    curr.bundle.totalFirstLoadKb = 230;
    expect(analyze([base, curr]).trend.bundle).toBe('degrading');
  });

  it('직전 번들이 0(측정 실패)이면 trend.bundle은 unmeasured 다 — 0→724 를 악화로 보지 않는다', () => {
    const prev = structuredClone(base);
    prev.bundle = { totalFirstLoadKb: 0, routes: [] };
    const curr = nextDeploy();
    curr.bundle.totalFirstLoadKb = 724;
    const result = analyze([prev, curr]);
    expect(result.trend.bundle).toBe('unmeasured');
    expect(result.regressions.some((r) => r.metric === 'bundle')).toBe(false);
  });

  it('이번 번들이 0(빌드 실패)이어도 unmeasured 다 — 200→0 을 개선으로 보지 않는다', () => {
    const curr = nextDeploy();
    curr.bundle = { totalFirstLoadKb: 0, routes: [] };
    expect(analyze([base, curr]).trend.bundle).toBe('unmeasured');
  });

  it('첫 로드 JS 기준(basis)이 바뀐 주는 비교하지 않는다 — 압축 전 562→gzip 211 을 개선으로, 반대를 회귀로 보지 않는다', () => {
    const curr = nextDeploy();
    curr.bundle = { totalFirstLoadKb: 900, routes: [], basis: 'gzip-common-v2' };
    const result = analyze([base, curr]);
    expect(result.trend.bundle).toBe('unmeasured');
    expect(result.regressions.some((r) => r.metric === 'bundle')).toBe(false);
  });

  it('기준이 같으면 예전처럼 번들 증가를 회귀로 잡는다', () => {
    const prev = structuredClone(base);
    prev.bundle = { totalFirstLoadKb: 200, routes: [], basis: 'gzip-common-v2' };
    const curr = nextDeploy();
    curr.bundle = { totalFirstLoadKb: 260, routes: [], basis: 'gzip-common-v2' };
    expect(analyze([prev, curr]).regressions.some((r) => r.metric === 'bundle')).toBe(true);
  });

  it('CLS 임계(0.1) 초과를 회귀로 잡는다', () => {
    const curr = nextDeploy();
    curr.pages[0].cwv.cls = 0.2;
    expect(analyze([base, curr]).regressions.some((r) => r.metric === 'cls')).toBe(true);
  });

  it('TBT가 임계를 넘고 노이즈 밴드보다 크게 직전 대비 악화되면 회귀로 잡는다', () => {
    const curr = nextDeploy();
    curr.pages[0].cwv.tbt = 350; // 150→350, +200ms > 밴드(max(spread 100, 100))
    curr.pages[0].tbtSpreadMs = 100;
    expect(analyze([base, curr]).regressions.some((r) => r.metric === 'tbt')).toBe(true);
  });

  it('TBT가 임계를 넘어도 노이즈 밴드 안에서 출렁이면 회귀로 잡지 않는다(허위경보 방지)', () => {
    const curr = nextDeploy();
    curr.pages[0].cwv.tbt = 213; // 절대값은 200 초과지만 (실측 사례: 121→213)
    curr.pages[0].tbtSpreadMs = 150; // 직전 대비 +63ms 는 표본 흔들림(±150) 안
    expect(analyze([base, curr]).regressions.some((r) => r.metric === 'tbt')).toBe(false);
  });
});

// 데스크탑 페이지 1건을 붙인 레코드. 모바일보다 스로틀이 약해 수치가 좋다.
const withDesktop = (r: QualityRecord): QualityRecord => {
  const clone = structuredClone(r);
  clone.desktopPages = [
    {
      name: 'home',
      url: 'https://shop.novera.town/ko',
      formFactor: 'desktop',
      lighthouse: {
        performance: 95,
        accessibility: 90,
        bestPractices: 90,
        seo: 100,
      },
      cwv: { lcp: 900, cls: 0.01, tbt: 80, fcp: 400, si: 800 },
      weight: { totalKb: 1000, imageKb: 400, scriptKb: 300 },
      samples: 3,
      lcpSpreadMs: 50,
      tbtSpreadMs: 10,
    },
  ];
  return clone;
};

describe('analyze — 실제 스로틀 LCP(realLcp)', () => {
  const withReal = (r: QualityRecord, lcp: number): QualityRecord => {
    r.pages[0].realLcp = lcp;
    r.pages[0].realFcp = 1800;
    return r;
  };

  it('두 레코드 모두 realLcp가 있으면 시뮬레이션이 크게 흔들려도 realLcp로만 판단한다', () => {
    const prev = withReal(structuredClone(base), 2500);
    const curr = withReal(nextDeploy(), 2600); // +100ms → 회귀 아님
    curr.pages[0].cwv.lcp = 8000; // 시뮬레이션은 +6000ms (Lantern 과대추정)
    const result = analyze([prev, curr]);
    expect(result.regressions.some((r) => r.metric === 'lcp')).toBe(false);
  });

  it('realLcp가 최소 회귀폭(700ms)을 넘게 나빠지면 회귀로 잡는다', () => {
    const prev = withReal(structuredClone(base), 2500);
    const curr = withReal(nextDeploy(), 3400); // +900ms
    const result = analyze([prev, curr]);
    const lcp = result.regressions.find((r) => r.metric === 'lcp');
    expect(lcp?.curr).toBe(3400);
    expect(lcp?.detail).toContain('실제 스로틀');
  });

  it('직전 레코드에 realLcp가 없으면(도입 첫 주) 예전처럼 시뮬레이션으로 판단한다', () => {
    const curr = withReal(nextDeploy(), 2500);
    curr.pages[0].cwv.lcp = 4500; // +2500ms > 밴드 1500
    const result = analyze([base, curr]);
    expect(result.regressions.some((r) => r.metric === 'lcp')).toBe(true);
  });
});

describe('analyze — 데스크탑 폼팩터', () => {
  it('직전에 데스크탑이 없으면(첫 데스크탑 측정) 회귀로 잡지 않는다', () => {
    const curr = withDesktop(nextDeploy());
    const result = analyze([base, curr]);
    expect(result.regressions.some((r) => r.formFactor === 'desktop')).toBe(
      false
    );
  });

  it('데스크탑끼리 비교해 Performance 하락을 회귀로 잡는다', () => {
    const prev = withDesktop(base);
    const curr = withDesktop(nextDeploy());
    curr.desktopPages![0].lighthouse.performance = 85; // 95 → 85 (-10)
    const result = analyze([prev, curr]);
    const reg = result.regressions.find((r) => r.formFactor === 'desktop');
    expect(reg?.metric).toBe('performance');
    expect(reg?.detail).toContain('[desktop]');
  });

  it('데스크탑 LCP는 모바일보다 좁은 노이즈 밴드(500ms)로 판정한다', () => {
    const prev = withDesktop(base);
    const curr = withDesktop(nextDeploy());
    // +700ms: 모바일 밴드(1500ms)면 안 잡히지만 데스크탑 밴드(500ms)로는 잡힌다.
    curr.desktopPages![0].cwv.lcp = 1600;
    const result = analyze([prev, curr]);
    expect(
      result.regressions.some(
        (r) => r.metric === 'lcp' && r.formFactor === 'desktop'
      )
    ).toBe(true);
  });

  it('데스크탑 TBT는 임계 150ms 기준으로 판정한다(모바일 200ms보다 엄격)', () => {
    const prev = withDesktop(base);
    const curr = withDesktop(nextDeploy());
    // 80 → 160ms: 모바일 임계(200)면 안 잡히지만 데스크탑 임계(150)는 넘는다.
    curr.desktopPages![0].cwv.tbt = 160;
    const result = analyze([prev, curr]);
    expect(
      result.regressions.some(
        (r) => r.metric === 'tbt' && r.formFactor === 'desktop'
      )
    ).toBe(true);
  });

  it('모바일 회귀와 데스크탑 회귀가 formFactor로 구분된다', () => {
    const prev = withDesktop(base);
    const curr = withDesktop(nextDeploy());
    curr.pages[0].lighthouse.performance = 80; // 모바일 -10
    curr.desktopPages![0].lighthouse.performance = 85; // 데스크탑 -10
    const result = analyze([prev, curr]);
    const perf = result.regressions.filter((r) => r.metric === 'performance');
    expect(perf).toHaveLength(2);
    expect(perf.map((r) => r.formFactor).sort()).toEqual([
      'desktop',
      'mobile',
    ]);
  });

  it('데스크탑 수치가 모바일보다 좋아도 폼팩터를 섞어 개선으로 판정하지 않는다', () => {
    // 모바일 LCP 2000ms 유지, 데스크탑 900ms. 섞어 비교하면 거대한 '개선'이 잡힌다.
    const prev = withDesktop(base);
    const curr = withDesktop(nextDeploy());
    const result = analyze([prev, curr]);
    expect(result.regressions).toHaveLength(0);
  });
});

describe('analyze — 같은 배포본 재측정(sameDeployment)', () => {
  it('gitRef가 직전과 같으면 코드 회귀가 아니므로 변동을 regressions로 잡지 않는다', () => {
    const curr = structuredClone(base); // gitRef 'old' 유지 → 동일 배포본
    curr.pages[0].lighthouse.performance = 70; // -20
    curr.pages[0].cwv.lcp = 20000; // +18000ms
    const result = analyze([base, curr]);
    expect(result.sameDeployment).toBe(true);
    expect(result.regressions).toHaveLength(0);
  });

  it('같은 배포본이면 잡혔을 회귀를 suppressedRegressions에 관찰용으로 보존한다', () => {
    const curr = structuredClone(base);
    curr.pages[0].lighthouse.performance = 70; // -20 (임계 초과지만 동일 배포본)
    const result = analyze([base, curr]);
    expect(result.sameDeployment).toBe(true);
    expect(result.suppressedRegressions.some((r) => r.metric === 'performance')).toBe(true);
  });

  it("gitRef가 'unknown'으로 같으면 해석 실패 sentinel이라 동일 배포본으로 보지 않고 회귀 감지를 유지한다", () => {
    const prev = structuredClone(base);
    prev.gitRef = 'unknown';
    const curr = structuredClone(base);
    curr.gitRef = 'unknown';
    curr.pages[0].lighthouse.performance = 70; // -20
    const result = analyze([prev, curr]);
    expect(result.sameDeployment).toBe(false);
    expect(result.regressions.some((r) => r.metric === 'performance')).toBe(true);
  });
});

describe('analyze — 측정 환경 변경(environmentChanges)', () => {
  const env = {
    chromeVersion: '153.0.8010.52',
    lighthouseVersion: '13.5.0',
    runnerImage: '20260920.314.1',
    benchmarkIndex: 1500,
  };
  const withEnv = (r: QualityRecord, e: typeof env): QualityRecord => ({
    ...r,
    environment: e,
  });

  it('Chrome 메이저가 바뀌면 러너 이미지와 함께 알린다 (2026-10-01 실제 사례)', () => {
    const prev = withEnv(base, env);
    const curr = withEnv(nextDeploy(), {
      ...env,
      chromeVersion: '154.0.8037.57',
      runnerImage: '20260927.320.1',
    });
    expect(analyze([prev, curr]).environmentChanges).toEqual([
      'Chrome 153.0.8010.52→154.0.8037.57',
      '러너 이미지 20260920.314.1→20260927.320.1',
    ]);
  });

  it('러너 이미지·Chrome 패치만 바뀌면 알리지 않는다 — 매주 경고가 뜨지 않게', () => {
    const prev = withEnv(base, env);
    const curr = withEnv(nextDeploy(), {
      ...env,
      chromeVersion: '153.0.8010.99',
      runnerImage: '20260927.320.1',
    });
    expect(analyze([prev, curr]).environmentChanges).toEqual([]);
  });

  it('Lighthouse 버전이 바뀌면 알린다', () => {
    const prev = withEnv(base, env);
    const curr = withEnv(nextDeploy(), { ...env, lighthouseVersion: '13.6.0' });
    expect(analyze([prev, curr]).environmentChanges).toEqual([
      'Lighthouse 13.5.0→13.6.0',
    ]);
  });

  it('직전 기록에 환경이 없거나 unknown 이면 비교하지 않는다(모름 ≠ 바뀜)', () => {
    const curr = withEnv(nextDeploy(), env);
    expect(analyze([base, curr]).environmentChanges).toEqual([]);

    const prev = withEnv(base, { ...env, chromeVersion: 'unknown' });
    const curr2 = withEnv(nextDeploy(), { ...env, chromeVersion: '154.0.1.1' });
    expect(analyze([prev, curr2]).environmentChanges).toEqual([]);
  });

  it('환경이 바뀌어도 회귀는 지우지 않는다 — 코드도 같이 바뀌었을 수 있다', () => {
    const prev = withEnv(base, env);
    const curr = withEnv(nextDeploy(), { ...env, chromeVersion: '154.0.1.1' });
    curr.pages[0].lighthouse.performance = 70;
    const result = analyze([prev, curr]);
    expect(result.environmentChanges.length).toBeGreaterThan(0);
    expect(result.regressions.some((r) => r.metric === 'performance')).toBe(true);
  });
});

describe("analyze — 러너 CPU 차이(cpuChange)", () => {
  const env = (benchmarkIndex: number) => ({
    chromeVersion: "157.0.0.0",
    lighthouseVersion: "13.6.0",
    runnerImage: "20261116.202.1",
    benchmarkIndex,
  });
  // 2026-11-24 #37 실제 사례: 성능지수 3011→2466, 모바일 TBT 293→519
  const tbtRegressed = (): QualityRecord => {
    const curr = nextDeploy();
    curr.pages[0].cwv.tbt = 519;
    return curr;
  };
  const prevWith = (idx: number): QualityRecord => {
    const prev = structuredClone(base);
    prev.pages[0].cwv.tbt = 293;
    prev.environment = env(idx);
    return prev;
  };

  it("성능지수가 15% 넘게 다르면 모바일 TBT 회귀를 보류로 옮긴다", () => {
    const curr = { ...tbtRegressed(), environment: env(2466) };
    const result = analyze([prevWith(3011), curr]);
    expect(result.cpuChange).toBe("러너 성능지수 3011→2466(-18%)");
    expect(result.regressions.some((r) => r.metric === "tbt")).toBe(false);
    expect(result.suppressedRegressions.map((r) => r.metric)).toEqual(["tbt"]);
    expect(result.environmentChanges).toContain(
      "러너 성능지수 3011→2466(-18%)",
    );
  });

  it("차이가 15% 아래면 TBT 회귀를 그대로 잡는다", () => {
    const curr = { ...tbtRegressed(), environment: env(2700) }; // -10%
    const result = analyze([prevWith(3011), curr]);
    expect(result.cpuChange).toBeNull();
    expect(result.regressions.some((r) => r.metric === "tbt")).toBe(true);
  });

  it.each([850, 749])("지수가 1000→%i이면 8점 하락을 보류하고 다른 회귀를 유지한다", (index) => {
    const curr = { ...nextDeploy(), environment: env(index) };
    curr.pages[0].lighthouse.performance = 82;
    curr.pages[0].cwv.lcp = 4800;
    curr.bundle.totalFirstLoadKb = 230;
    const result = analyze([prevWith(1000), curr]);
    expect(result.suppressedRegressions).toMatchObject([
      { metric: "performance", prev: 90, curr: 82, runnerCpuChange: result.cpuChange },
    ]);
    expect(result.regressions.map((r) => r.metric)).toEqual(["lcp", "bundle"]);
  });

  it.each([851, 1250, 0, NaN, Infinity])("지수가 1000→%i이면 점수 하락을 그대로 잡는다", (index) => {
    const curr = { ...nextDeploy(), environment: env(index) };
    curr.pages[0].lighthouse.performance = 80;
    const result = analyze([prevWith(1000), curr]);
    expect(result.regressions).toMatchObject([{ metric: "performance" }]);
    expect(result.suppressedRegressions).toEqual([]);
  });

  it("분할 측정은 같은 화면·기기의 지수만 쓰고 다른 묶음의 대표값을 빌리지 않는다", () => {
    const prev = prevWith(4000);
    const curr = { ...nextDeploy(), environment: env(3000) };
    curr.pages[0].lighthouse.performance = 80;
    prev.pages = [
      { ...prev.pages[0], benchmarkIndex: 4000 },
      { ...prev.pages[0], name: "blog", benchmarkIndex: 2500 },
      { ...prev.pages[0], name: "story", benchmarkIndex: 3500 },
    ];
    curr.pages = [
      { ...curr.pages[0], name: "story" },
      { ...curr.pages[0], name: "blog", benchmarkIndex: 2500 },
      { ...curr.pages[0], benchmarkIndex: 3000 },
    ];
    prev.desktopPages = [{ ...prev.pages[0], benchmarkIndex: 3000 }, prev.pages[1]];
    curr.desktopPages = [
      { ...curr.pages[2], benchmarkIndex: 3000 },
      { ...curr.pages[1], benchmarkIndex: 2000 },
    ];
    const result = analyze([prev, curr]);
    expect(result.regressions).toMatchObject([
      { page: "story", formFactor: "mobile" },
      { page: "blog", formFactor: "mobile" },
      { page: "home", formFactor: "desktop" },
    ]);
    expect(result.suppressedRegressions).toMatchObject([
      { page: "home", formFactor: "mobile", runnerCpuChange: "러너 성능지수 4000→3000(-25%)" },
      { page: "blog", formFactor: "desktop", runnerCpuChange: "러너 성능지수 2500→2000(-20%)" },
    ]);
  });

  it("동일 배포본의 재측정을 CPU 보류로 표시하지 않는다", () => {
    const curr = prevWith(2000);
    curr.pages[0].lighthouse.performance = 80;
    const result = analyze([prevWith(3000), curr]);
    expect(result.suppressedRegressions).toHaveLength(1);
    expect(result.suppressedRegressions[0].runnerCpuChange).toBeUndefined();
  });

  it("CPU 가 달라도 전송량 회귀는 지우지 않는다", () => {
    const curr = { ...tbtRegressed(), environment: env(2466) };
    curr.pages[0].weight = { totalKb: 2000, imageKb: 400, scriptKb: 300 }; // 전송량 2배
    const result = analyze([prevWith(3011), curr]);
    expect(result.regressions.some((r) => r.metric === "weight")).toBe(true);
  });

  it("직전 성능지수가 없으면(옛 기록) 비교하지 않는다", () => {
    const prev = prevWith(0);
    const curr = { ...tbtRegressed(), environment: env(2466) };
    const result = analyze([prev, curr]);
    expect(result.cpuChange).toBeNull();
    expect(result.regressions.some((r) => r.metric === "tbt")).toBe(true);
  });
});
