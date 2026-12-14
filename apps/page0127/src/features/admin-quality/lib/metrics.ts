import { toKstDateKey } from '@/shared/lib/date';

import { type Verdict, verdict } from './verdict';

import type { PageMetrics, QualityRecord } from '@repo/quality/types';

// 그리드·추세가 함께 쓰는 지표. 시안에서 확정한 열: 성능 / LCP(랩) / 전송 / CLS
// + 2026-11-16 추가: LCP(실제) — 같은 느린4G·CPU 4x 조건을 브라우저에 직접 걸어 잰 값.
// (LCP 랩과 전송량은 판정 색을 안 매긴다 — 회선/콘텐츠 영향이라 코드 신호로 보기 어렵다.)
export type MetricKey = 'perf' | 'lcp' | 'lcpReal' | 'weight' | 'cls';
export type FormFactor = 'mobile' | 'desktop';

export type MetricDef = {
  key: MetricKey;
  label: string;
  lowerIsBetter: boolean;
  // PageMetrics에서 값을 꺼낸다. 구 레코드는 weight가 없을 수 있어 number | undefined.
  read: (p: PageMetrics) => number | undefined;
  format: (v: number) => string;
  formatDelta: (d: number) => string;
  // 판정이 없는 지표(LCP 랩·전송)는 null → 회색 처리.
  verdict: ((v: number) => Verdict) | null;
};

const fmtMs = (v: number) =>
  v >= 1000 ? `${(v / 1000).toFixed(1)}s` : `${Math.round(v)}ms`;

// 성능 점수(0~100) 판정 — Lighthouse 표준 구간. verdict.ts는 CWV/랩 지표만 다뤄
// 점수 밴드는 여기서 정의한다.
export const perfVerdict = (v: number): Verdict =>
  v >= 90 ? 'pass' : v >= 50 ? 'warn' : 'fail';

export const METRICS: Record<MetricKey, MetricDef> = {
  perf: {
    key: 'perf',
    label: '성능',
    lowerIsBetter: false,
    read: (p) => p.lighthouse.performance,
    format: (v) => String(Math.round(v)),
    formatDelta: (d) => String(Math.round(Math.abs(d))),
    verdict: perfVerdict,
  },
  lcp: {
    key: 'lcp',
    label: 'LCP(랩)',
    lowerIsBetter: true,
    read: (p) => p.cwv.lcp,
    format: fmtMs,
    formatDelta: (d) => fmtMs(Math.abs(d)),
    verdict: null,
  },
  // 실제 스로틀 LCP — 모바일만, 11/16 이후 레코드만 있다(이전 주는 '–').
  // LCP(랩)는 스트리밍 페이지에서 JS 다운로드까지 더해 2~3배 부푼다.
  // 실사용자 기준(2.5초)과 같은 눈금이라 판정 색을 매긴다.
  lcpReal: {
    key: 'lcpReal',
    label: 'LCP(실제)',
    lowerIsBetter: true,
    read: (p) => p.realLcp,
    format: fmtMs,
    formatDelta: (d) => fmtMs(Math.abs(d)),
    verdict: (v) => verdict('fieldLcpP75', v, 'mobile'),
  },
  weight: {
    key: 'weight',
    label: '전송',
    lowerIsBetter: true,
    read: (p) => p.weight?.totalKb,
    format: (v) => `${Math.round(v)}KB`,
    formatDelta: (d) => `${Math.round(Math.abs(d))}KB`,
    verdict: null,
  },
  cls: {
    key: 'cls',
    label: 'CLS',
    lowerIsBetter: true,
    read: (p) => p.cwv.cls,
    format: (v) => v.toFixed(2),
    formatDelta: (d) => Math.abs(d).toFixed(2),
    verdict: (v) => verdict('cls', v, 'mobile'),
  },
};

export const METRIC_ORDER: MetricKey[] = [
  'perf',
  'lcp',
  'lcpReal',
  'weight',
  'cls',
];

// 페이지 선 색 — dataviz 카테고리 순서(파랑·주황·아쿠아·노랑·마젠타…). 페이지 순번대로 배정.
export const PAGE_PALETTE = [
  '#2a78d6',
  '#eb6834',
  '#1baf7a',
  '#eda100',
  '#e87ba4',
  '#4a3aa7',
  '#008300',
  '#aa4c0f',
  '#087e8b',
  '#922f73',
  '#695329',
  '#1b4775',
  '#ac2833',
  '#53652a',
];

export const pagesOf = (r: QualityRecord, ff: FormFactor): PageMetrics[] =>
  ff === 'mobile' ? r.pages : (r.desktopPages ?? []);

export const RECENT_MEASUREMENT_COUNT = 8;

export const measurementDateLabel = (iso: string): string =>
  toKstDateKey(new Date(iso)).slice(5).replace('-', '/');

export type MetricSeries = { page: string; values: (number | null)[] };

// 레코드들(오래된→최신)을 페이지별 값 배열로. 각 배열은 records와 같은 길이로 정렬되고,
// 그 레코드에 해당 페이지/값이 없으면 null(선이 끊긴다). 페이지 순서는 "가장 최신 레코드" 기준.
export const buildSeries = (
  records: QualityRecord[],
  ff: FormFactor,
  def: MetricDef
): MetricSeries[] => {
  if (records.length === 0) return [];

  // 페이지 순서: 최신 레코드부터 훑어 처음 등장하는 순서를 표준으로. (최신 레코드가 비면 그 다음.)
  const order: string[] = [];
  for (let i = records.length - 1; i >= 0; i--) {
    for (const p of pagesOf(records[i], ff)) {
      if (!order.includes(p.name)) order.push(p.name);
    }
  }

  return order.map((name) => ({
    page: name,
    values: records.map((r) => {
      const page = pagesOf(r, ff).find((p) => p.name === name);
      const v = page ? def.read(page) : undefined;
      return v == null ? null : v;
    }),
  }));
};

export type Dir = 'up' | 'down' | 'flat'; // up=개선, down=악화, flat=변화 없음

// 마지막 두 유효값으로 최신값·증감·방향. lowerIsBetter면 감소가 개선.
export const seriesDelta = (
  values: (number | null)[],
  lowerIsBetter: boolean
): { last: number | null; delta: number | null; dir: Dir } => {
  const nn = values.filter((v): v is number => v != null);
  if (nn.length === 0) return { last: null, delta: null, dir: 'flat' };
  const last = nn[nn.length - 1];
  if (nn.length === 1) return { last, delta: null, dir: 'flat' };
  const prev = nn[nn.length - 2];
  const d = last - prev;
  const rel = prev !== 0 ? Math.abs(d) / Math.abs(prev) : Math.abs(d);
  if (rel < 0.008) return { last, delta: d, dir: 'flat' };
  const improved = lowerIsBetter ? d < 0 : d > 0;
  return { last, delta: d, dir: improved ? 'up' : 'down' };
};

// 서버에서 한 번 만들어 그리드(서버)·추세(클라)로 함께 넘기는 압축 페이로드.
export type TrendPayload = {
  weeks: string[]; // x축 라벨, records 순서(오래된→최신)
  pages: string[]; // 표준 페이지 순서(모바일 기준, 없으면 데스크탑)
  // 페이지 키 → 최신 측정이 실제로 잰 주소(운영 전체 URL). 표의 바로가기 링크에 쓴다.
  // config 에서 책·사용자를 바꿔도 기록을 따라가므로 링크가 어긋나지 않는다.
  urls: Record<string, string>;
  mobile: Record<MetricKey, MetricSeries[]>;
  desktop: Record<MetricKey, MetricSeries[]>;
};

export const buildTrendPayload = (records: QualityRecord[]): TrendPayload => {
  // 최신 측정에 없는 페이지(측정 목록에서 뺀 페이지)는 표·추세 모두에서 뺀다.
  // 예: /about 은 2026-10-25 /updates 로 옮겨 측정을 그만뒀는데, 예전 기록의
  // 마지막 값(10/19)이 한눈에 표에 최신처럼 남아 있었다.
  // 최신 레코드에 그 폼팩터가 아예 없으면(측정 실패 등) 거르지 않는다.
  const latest = records[records.length - 1];
  const byFf = (ff: FormFactor) => {
    const current = new Set(
      latest ? pagesOf(latest, ff).map((p) => p.name) : []
    );
    const keep = (s: MetricSeries) => current.size === 0 || current.has(s.page);
    return Object.fromEntries(
      METRIC_ORDER.map((k) => [
        k,
        buildSeries(records, ff, METRICS[k]).filter(keep),
      ])
    ) as Record<MetricKey, MetricSeries[]>;
  };

  const mobile = byFf('mobile');
  const pages = (
    mobile.perf.length
      ? mobile.perf
      : buildSeries(records, 'desktop', METRICS.perf)
  ).map((s) => s.page);

  // 데스크탑을 먼저 깔고 모바일로 덮는다 — 둘 다 같은 주소를 재지만 모바일이 기준이다
  const urls: Record<string, string> = {};
  if (latest) {
    for (const ff of ['desktop', 'mobile'] as const) {
      for (const p of pagesOf(latest, ff)) if (p.url) urls[p.name] = p.url;
    }
  }

  return {
    weeks: records.map((r) => measurementDateLabel(r.timestamp)),
    pages,
    urls,
    mobile,
    desktop: byFf('desktop'),
  };
};

// LCP(실제)는 모바일만 잰다(packages/quality run.ts). 데스크탑은 스로틀이 없어
// 랩 LCP와 실제 값이 거의 같으므로, 빈 칸이 '측정 실패'로 읽히지 않게 이유를 적는다.
export const DESKTOP_REAL_LCP_NOTE =
  '데스크탑은 랩 LCP로 충분해 따로 재지 않아요. LCP(랩) 탭을 보세요.';
