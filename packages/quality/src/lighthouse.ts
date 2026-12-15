import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import { userAgents } from 'lighthouse/core/config/constants.js';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';

import type {
  CoreWebVitals,
  FormFactor,
  LighthouseScores,
  LostAudit,
  MeasureEnvironment,
  WeightMetrics,
} from './types';

export type LighthouseResult = {
  lighthouse: LighthouseScores;
  cwv: CoreWebVitals;
  weight: WeightMetrics;
  environment: MeasureEnvironment;
  lostAudits: LostAudit[];
};

// 감사 원인을 모으는 카테고리. 성능은 지표(cwv)로 따로 보므로 뺀다.
const LOST_AUDIT_CATEGORIES = [
  ['best-practices', 'bestPractices'],
  ['accessibility', 'accessibility'],
  ['seo', 'seo'],
] as const;

/**
 * Lighthouse 가 흉내 내는 브라우저 이름(UA) 끝에 `Chrome-Lighthouse` 를 붙인다.
 *
 * 왜(2026-11-30): Lighthouse 13 부터 UA 에서 `Chrome-Lighthouse` 가 빠졌다. 앱은
 * next.config 의 htmlLimitedBots 에 이 이름이 있을 때만 제목·설명(meta)을 <head> 에
 * 넣어 보내고, 아니면 사람 방문자처럼 본문 끝에 흘려보낸다(스트리밍 메타데이터).
 * 그래서 매번 새로 그리는 내 서재(/[username])만 "설명 없음"으로 SEO 92점이 나왔다.
 * 구글봇·네이버·카카오는 목록에 있어 head 로 받는다 — 검색엔진이 받는 HTML 과 같은 것을
 * 재려고 이름을 붙인다.
 */
export const LIGHTHOUSE_UA_TOKEN = 'Chrome-Lighthouse';

export const lighthouseUserAgent = (formFactor: FormFactor): string => {
  const base = formFactor === 'desktop' ? userAgents.desktop : userAgents.mobile;
  return base.includes(LIGHTHOUSE_UA_TOKEN)
    ? base
    : `${base} ${LIGHTHOUSE_UA_TOKEN}`;
};

/**
 * 점수 계산에서 빼는 감사 — Clarity 쿠키 감점(2026-12-03 HJ 결정 A).
 *
 * 왜: 2026-11-23 결정으로 측정 방문에도 Clarity 를 그대로 붙인다(실사용자와 같은 성능 조건,
 * MicrosoftClarity.tsx). 그러면 Clarity 가 심는 마이크로소프트 쿠키(MUID·SM·CLID)가
 * 서드파티 쿠키로 잡혀, 모든 페이지 권장사항이 같은 이유로 77점이 된다(가중치 5+1).
 * 알고 고른 비용이 매주 같은 감점으로 찍히면 진짜 회귀를 가린다. 그래서 Clarity 는 붙인 채
 * 이 두 감사만 계산에서 뺀다 → 성능 조건은 그대로, 권장사항은 코드 문제만 반영한다.
 *
 * 대가: 구글 PageSpeed Insights 같은 외부 Lighthouse 는 여전히 77점으로 본다(같은 사이트, 다른 점수).
 * inspector-issues 는 쿠키 말고 다른 DevTools 경고도 담는 감사라, 그런 경고는 이제 여기서 안 보인다
 * (콘솔 에러는 errors-in-console 이 따로 잡는다).
 */
export const SKIPPED_AUDITS = ['third-party-cookies', 'inspector-issues'];

const MAX_ITEMS = 3;
const MAX_ITEM_CHARS = 200;

type LhrAuditItem = Record<string, unknown>;
type LhrForLostAudits = {
  categories: Record<
    string,
    { auditRefs?: { id: string; weight: number }[] } | undefined
  >;
  audits: Record<
    string,
    | {
        score: number | null;
        title?: string;
        details?: { items?: LhrAuditItem[] };
      }
    | undefined
  >;
};

const str = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : undefined;

/**
 * 감사 항목(details.items) 한 줄을 사람이 읽을 문장으로 줄인다.
 * 감사마다 칸 이름이 달라서(콘솔 에러는 description·sourceLocation, 쿠키는 url·name,
 * 접근성은 node.snippet) 아는 칸을 차례로 모은다. 하나도 없으면 JSON 앞부분.
 */
export const summarizeAuditItem = (item: LhrAuditItem): string => {
  const loc = item.sourceLocation as { url?: unknown } | undefined;
  const node = (item.node ?? item.source) as { snippet?: unknown } | undefined;
  const sub = item.subItems as { items?: LhrAuditItem[] } | undefined;
  const parts = [
    str(item.issueType),
    str(item.name),
    str(item.description),
    str(item.value),
    str(loc?.url) ?? str(item.url) ?? str(item.source),
    str(node?.snippet),
    str(sub?.items?.[0]?.url),
  ].filter((v, i, a): v is string => !!v && a.indexOf(v) === i);
  const text = parts.length ? parts.join(' · ') : JSON.stringify(item);
  return text.slice(0, MAX_ITEM_CHARS);
};

/**
 * 점수를 깎은 감사만 꺼낸다(가중치 > 0, 점수 < 1).
 * score null(해당 없음·정보용)은 점수에 안 들어가므로 뺀다.
 */
export const extractLostAudits = (lhr: LhrForLostAudits): LostAudit[] => {
  const lost: LostAudit[] = [];
  for (const [lhId, key] of LOST_AUDIT_CATEGORIES) {
    for (const ref of lhr.categories[lhId]?.auditRefs ?? []) {
      const audit = lhr.audits[ref.id];
      if (ref.weight <= 0 || !audit || audit.score === null) continue;
      if (audit.score >= 1) continue;
      lost.push({
        id: ref.id,
        category: key,
        weight: ref.weight,
        title: audit.title ?? ref.id,
        items: (audit.details?.items ?? [])
          .slice(0, MAX_ITEMS)
          .map(summarizeAuditItem),
      });
    }
  }
  return lost;
};

/**
 * 표본 N회의 감사 목록을 합친다. 한 번이라도 깎인 감사는 남긴다(가끔 깎이는 것도 단서다).
 * 같은 감사면 먼저 나온 표본의 원인을 쓴다. 가중치 큰 순 → 점수에 큰 것부터 보이게.
 */
export const mergeLostAudits = (samples: LostAudit[][]): LostAudit[] => {
  const byKey = new Map<string, LostAudit>();
  for (const list of samples) {
    for (const a of list) {
      const key = `${a.category}:${a.id}`;
      if (!byKey.has(key)) byKey.set(key, a);
    }
  }
  return [...byKey.values()].sort((a, b) => b.weight - a.weight);
};

/**
 * Lighthouse 결과(lhr)에서 측정 환경을 꺼낸다.
 *
 * Chrome 버전은 hostUserAgent 에 들어 있다. 헤드리스면 'HeadlessChrome/154.0…'
 * 처럼 오므로 두 형태를 다 받는다. 러너 이미지는 GitHub 러너가 넣어 주는
 * ImageVersion 환경변수에서 읽는다.
 */
export const extractEnvironment = (
  lhr: {
    lighthouseVersion?: string;
    environment?: { hostUserAgent?: string; benchmarkIndex?: number };
  },
  runnerImage: string | undefined
): MeasureEnvironment => ({
  chromeVersion:
    lhr.environment?.hostUserAgent?.match(/Chrome\/([\d.]+)/)?.[1] ?? 'unknown',
  lighthouseVersion: lhr.lighthouseVersion ?? 'unknown',
  runnerImage: runnerImage ?? 'local',
  benchmarkIndex: Math.round(lhr.environment?.benchmarkIndex ?? 0),
});

/**
 * 측정이 "실패한 페이지"를 쟀으면 던진다.
 *
 * Lighthouse 는 404·DNS 실패여도 예외 없이 결과를 돌려주고, 대신
 * lhr.runtimeError(예: ERRORED_DOCUMENT_REQUEST)를 채우고 점수를 null 로 둔다.
 * 아래 score() 가 null 을 0 으로 바꾸기 때문에 그냥 두면 **"성능 0점"이
 * 정상 기록처럼 저장**되고 회귀로 잡힌다(2026-10-05, 사용자명 변경으로 앵커 404).
 * 0점을 남기느니 측정을 실패시켜 이슈 알림(quality.yml)이 울리게 한다.
 */
export const assertMeasurable = (
  lhr: { runtimeError?: { code: string; message: string } },
  url: string
): void => {
  if (lhr.runtimeError) {
    throw new Error(
      `Lighthouse 측정 불가(${lhr.runtimeError.code}): ${url} — ${lhr.runtimeError.message}`
    );
  }
};

// 중앙값(median): 정렬 후 가운데. 짝수 표본이면 두 가운데 평균을 반올림.
// 단발 Lighthouse 의 LCP/SI 노이즈를 걷어내는 핵심 도구.
export const median = (nums: number[]): number => {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

const score = (v: number | null | undefined): number =>
  Math.round((v ?? 0) * 100);

const kb = (bytes: number | null | undefined): number =>
  Math.round((bytes ?? 0) / 1024);

// Lighthouse `resource-summary` audit 에서 리소스 유형별 transferSize 추출.
const extractWeight = (audits: Record<string, unknown>): WeightMetrics => {
  const summary = audits['resource-summary'] as
    | {
        details?: {
          items?: { resourceType?: string; transferSize?: number }[];
        };
      }
    | undefined;
  const items = summary?.details?.items ?? [];
  const byType = (type: string): number =>
    kb(items.find((i) => i.resourceType === type)?.transferSize);
  return {
    totalKb: byType('total'),
    imageKb: byType('image'),
    scriptKb: byType('script'),
  };
};

// 단발 측정. measureLighthouseMedian 의 내부 표본 1회로도 쓰인다.
// formFactor='mobile'(기본)은 Lighthouse 기본 프리셋(느린4G·CPU 4x 스로틀),
// 'desktop'은 lighthouse 번들 desktop-config(빠른4G·CPU 스로틀 없음·1350x940).
export const measureLighthouse = async (
  url: string,
  formFactor: FormFactor = 'mobile'
): Promise<LighthouseResult> => {
  const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless'] });
  try {
    const runnerResult = await lighthouse(
      url,
      {
        port: chrome.port,
        output: 'json',
        emulatedUserAgent: lighthouseUserAgent(formFactor),
        skipAudits: SKIPPED_AUDITS,
        onlyCategories: [
          'performance',
          'accessibility',
          'best-practices',
          'seo',
        ],
      },
      formFactor === 'desktop' ? desktopConfig : undefined
    );
    if (!runnerResult) throw new Error(`Lighthouse 결과 없음: ${url}`);
    assertMeasurable(runnerResult.lhr, url);
    const { categories, audits } = runnerResult.lhr;
    const numeric = (id: string): number =>
      Math.round(audits[id]?.numericValue ?? 0);

    return {
      lighthouse: {
        performance: score(categories.performance?.score),
        accessibility: score(categories.accessibility?.score),
        bestPractices: score(categories['best-practices']?.score),
        seo: score(categories.seo?.score),
      },
      cwv: {
        lcp: numeric('largest-contentful-paint'),
        cls: Number(
          (audits['cumulative-layout-shift']?.numericValue ?? 0).toFixed(3)
        ),
        tbt: numeric('total-blocking-time'),
        fcp: numeric('first-contentful-paint'),
        si: numeric('speed-index'),
      },
      weight: extractWeight(audits as Record<string, unknown>),
      lostAudits: extractLostAudits(runnerResult.lhr as LhrForLostAudits),
      environment: extractEnvironment(
        runnerResult.lhr,
        process.env.ImageVersion
      ),
    };
  } finally {
    await chrome.kill();
  }
};

export type MedianLighthouseResult = LighthouseResult & {
  samples: number;
  lcpSpreadMs: number; // 표본 LCP 최대-최소
  tbtSpreadMs: number; // 표본 TBT 최대-최소
};

// N회 측정 후 각 지표의 중앙값을 취해 노이즈를 제거한다.
// 바이트(weight)는 표본 간 안정적이라 median 이 곧 대표값.
// lcpSpreadMs(최대-최소)로 "이 LCP가 얼마나 못 믿을 값인지"를 함께 남긴다.
export const measureLighthouseMedian = async (
  url: string,
  runs: number,
  formFactor: FormFactor = 'mobile'
): Promise<MedianLighthouseResult> => {
  const n = Math.max(1, Math.floor(runs));
  const results: LighthouseResult[] = [];
  for (let i = 0; i < n; i += 1) {
    results.push(await measureLighthouse(url, formFactor));
  }
  const pick = (f: (r: LighthouseResult) => number): number =>
    median(results.map(f));
  const lcps = results.map((r) => r.cwv.lcp);
  const tbts = results.map((r) => r.cwv.tbt);

  return {
    lighthouse: {
      performance: pick((r) => r.lighthouse.performance),
      accessibility: pick((r) => r.lighthouse.accessibility),
      bestPractices: pick((r) => r.lighthouse.bestPractices),
      seo: pick((r) => r.lighthouse.seo),
    },
    cwv: {
      lcp: pick((r) => r.cwv.lcp),
      cls: Number(median(results.map((r) => r.cwv.cls * 1000)) / 1000),
      tbt: pick((r) => r.cwv.tbt),
      fcp: pick((r) => r.cwv.fcp),
      si: pick((r) => r.cwv.si),
    },
    weight: {
      totalKb: pick((r) => r.weight.totalKb),
      imageKb: pick((r) => r.weight.imageKb),
      scriptKb: pick((r) => r.weight.scriptKb),
    },
    // 버전류는 한 측정 안에서 같다. 성능 지수만 실행마다 출렁여 중앙값을 쓴다.
    environment: {
      ...results[0].environment,
      benchmarkIndex: pick((r) => r.environment.benchmarkIndex),
    },
    lostAudits: mergeLostAudits(results.map((r) => r.lostAudits)),
    samples: n,
    lcpSpreadMs: lcps.length ? Math.max(...lcps) - Math.min(...lcps) : 0,
    tbtSpreadMs: tbts.length ? Math.max(...tbts) - Math.min(...tbts) : 0,
  };
};

export type RealVitals = { lcp: number; fcp: number };

// lhr 에서 LCP·FCP 만 꺼낸다(테스트 가능하게 분리).
export const extractRealVitals = (lhr: {
  audits: Record<string, { numericValue?: number } | undefined>;
}): RealVitals => ({
  lcp: Math.round(lhr.audits['largest-contentful-paint']?.numericValue ?? 0),
  fcp: Math.round(lhr.audits['first-contentful-paint']?.numericValue ?? 0),
});

/**
 * 실제 스로틀(devtools) LCP — mobile 전용.
 *
 * 기본 측정(simulate = Lantern)은 빠르게 한 번 로드한 뒤 "느린 폰이면 몇 초?"를
 * 계산한다. 이때 관측 LCP 보다 먼저 끝난 요청은 전부 LCP 가 기다린 것으로 엮는다.
 * 스트리밍 SSR(loading.tsx·Suspense)로 본문이 늦게 도착하는 페이지는 그 사이에
 * JS 번들이 다 받아지므로, 실제로는 JS 없이 그려지는 글자 LCP 에 JS 다운로드
 * 시간이 통째로 더해져 7~8초로 부풀었다(2026-11-16 분석, 실제 스로틀 2.1~2.8초).
 *
 * devtools 모드는 같은 조건(느린4G 1.6Mbps·RTT 150ms·CPU 4x)을 브라우저에 직접 건다.
 * 대신 실제로 느리게 로드하므로 오래 걸리고, 표본 간 흔들림도 조금 더 크다.
 */
export const measureRealVitals = async (url: string): Promise<RealVitals> => {
  const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless'] });
  try {
    const runnerResult = await lighthouse(url, {
      port: chrome.port,
      output: 'json',
      emulatedUserAgent: lighthouseUserAgent('mobile'),
      onlyCategories: ['performance'],
      throttlingMethod: 'devtools',
    });
    if (!runnerResult) throw new Error(`Lighthouse 결과 없음: ${url}`);
    assertMeasurable(runnerResult.lhr, url);
    return extractRealVitals(runnerResult.lhr);
  } finally {
    await chrome.kill();
  }
};

// N회 실제 스로틀 측정의 중앙값.
export const measureRealVitalsMedian = async (
  url: string,
  runs: number
): Promise<RealVitals> => {
  const results: RealVitals[] = [];
  for (let i = 0; i < Math.max(1, Math.floor(runs)); i += 1) {
    results.push(await measureRealVitals(url));
  }
  return {
    lcp: median(results.map((r) => r.lcp)),
    fcp: median(results.map((r) => r.fcp)),
  };
};
