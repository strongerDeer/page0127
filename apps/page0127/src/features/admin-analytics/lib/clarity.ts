/**
 * Clarity 스냅샷(원본 JSON) → 화면 숫자. 순수 함수.
 *
 * 응답 모양(2026-12-01 HJ 맥에서 실제 호출로 확인 — 추측 아님):
 *   [{ metricName, information: [{...}] }]
 *   Traffic        { totalSessionCount, totalBotSessionCount, distinctUserCount, pagesPerSessionPercentage }
 *   ScrollDepth    { averageScrollDepth }
 *   EngagementTime { totalTime, activeTime }
 *   DeadClickCount·RageClickCount·QuickbackClick·ErrorClickCount·ScriptErrorCount·ExcessiveScroll
 *                  { sessionsCount, sessionsWithMetricPercentage, sessionsWithoutMetricPercentage, pagesViews, subTotal, Url? }
 * 숫자가 문자열로 올 때가 있어(subTotal "3") 모두 Number 로 읽는다.
 */

type Info = Record<string, unknown>;
type Metric = { metricName?: unknown; information?: unknown };

/** 크론이 저장한 하루치 — shared/lib/metric-snapshots/clarity.ts 의 ClarityPayload 와 같은 모양 */
export type ClarityPayloadLike = { totals: unknown; byUrl: unknown };

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

const infos = (payload: unknown, name: string): Info[] => {
  if (!Array.isArray(payload)) return [];
  const m = (payload as Metric[]).find((x) => x?.metricName === name);
  return Array.isArray(m?.information) ? (m.information as Info[]) : [];
};

const first = (payload: unknown, name: string, key: string): number | null =>
  num(infos(payload, name)[0]?.[key]);

/** 문제 지표 — 화면 이름과 Clarity 이름 */
export const CLARITY_PROBLEMS = [
  {
    key: 'DeadClickCount',
    label: '데드 클릭',
    hint: '눌러도 아무 반응 없는 곳을 누름',
  },
  {
    key: 'RageClickCount',
    label: '분노 클릭',
    hint: '같은 곳을 짧게 여러 번 누름',
  },
  {
    key: 'QuickbackClick',
    label: '빠른 뒤로가기',
    hint: '들어갔다가 바로 돌아 나옴',
  },
  {
    key: 'ExcessiveScroll',
    label: '과도한 스크롤',
    hint: '찾는 걸 못 찾고 위아래로 헤맴',
  },
  {
    key: 'ErrorClickCount',
    label: '에러 클릭',
    hint: '누른 뒤 자바스크립트 에러',
  },
] as const;

export type ClarityProblemKey = (typeof CLARITY_PROBLEMS)[number]['key'];

export type ClarityDaySummary = {
  sessions: number | null;
  botSessions: number | null;
  users: number | null;
  scrollDepth: number | null;
  /** Clarity 대시보드의 '활성 시간'과 같은 값(초) */
  activeTime: number | null;
  /** 문제가 생긴 세션 비율 0~100 */
  problems: Record<ClarityProblemKey, number | null>;
};

export const summarizeClarityDay = (totals: unknown): ClarityDaySummary => ({
  sessions: first(totals, 'Traffic', 'totalSessionCount'),
  botSessions: first(totals, 'Traffic', 'totalBotSessionCount'),
  users: first(totals, 'Traffic', 'distinctUserCount'),
  scrollDepth: first(totals, 'ScrollDepth', 'averageScrollDepth'),
  activeTime: first(totals, 'EngagementTime', 'activeTime'),
  problems: Object.fromEntries(
    CLARITY_PROBLEMS.map((p) => [
      p.key,
      first(totals, p.key, 'sessionsWithMetricPercentage'),
    ])
  ) as Record<ClarityProblemKey, number | null>,
});

/** 여러 날 세션 합 — 이번 주 한눈에 칸 */
export const sumClaritySessions = (payloads: ClarityPayloadLike[]): number =>
  payloads.reduce(
    (sum, p) => sum + (summarizeClarityDay(p.totals).sessions ?? 0),
    0
  );

export type ClarityRangeSummary = {
  days: number;
  sessions: number;
  botSessions: number;
  /** 세션 가중 평균 */
  scrollDepth: number | null;
  activeTime: number | null;
  problems: Record<ClarityProblemKey, number | null>;
  daily: { date: string; sessions: number }[];
};

/**
 * 기간 요약. 비율·평균은 **세션으로 가중**한다 —
 * 세션 1개인 날의 분노 클릭 100% 가 세션 30개인 날의 0% 와 같은 무게면 숫자가 출렁인다.
 */
export const summarizeClarityRange = (
  days: { date: string; payload: ClarityPayloadLike }[]
): ClarityRangeSummary => {
  const parsed = days.map((d) => ({
    date: d.date,
    s: summarizeClarityDay(d.payload.totals),
  }));
  const weighted = (pick: (s: ClarityDaySummary) => number | null) => {
    let w = 0;
    let sum = 0;
    for (const { s } of parsed) {
      const v = pick(s);
      const n = s.sessions ?? 0;
      if (v === null || n === 0) continue;
      w += n;
      sum += v * n;
    }
    return w === 0 ? null : sum / w;
  };
  return {
    days: parsed.length,
    sessions: parsed.reduce((a, { s }) => a + (s.sessions ?? 0), 0),
    botSessions: parsed.reduce((a, { s }) => a + (s.botSessions ?? 0), 0),
    scrollDepth: weighted((s) => s.scrollDepth),
    activeTime: weighted((s) => s.activeTime),
    problems: Object.fromEntries(
      CLARITY_PROBLEMS.map((p) => [p.key, weighted((s) => s.problems[p.key])])
    ) as Record<ClarityProblemKey, number | null>,
    daily: parsed.map(({ date, s }) => ({ date, sessions: s.sessions ?? 0 })),
  };
};

/** 'https://page0127.com/blog/a?utm=x' → '/blog/a' — 같은 페이지를 한 줄로 */
const pathOf = (url: unknown): string | null => {
  if (typeof url !== 'string' || !url) return null;
  try {
    const p = new URL(url).pathname;
    return p.length > 1 ? p.replace(/\/+$/, '') : p;
  } catch {
    return url;
  }
};

export type ClarityProblemPage = {
  path: string;
  /** 문제가 생긴 세션 수(추정 = 세션 × 비율) */
  affected: number;
  sessions: number;
};

/**
 * 문제 지표별로 "어느 페이지에서 많이 났나" 상위 N.
 * 주소별 줄에는 세션 수와 비율만 와서, 문제 세션 수 = 세션 × 비율 / 100 으로 되살린다.
 */
export const topProblemPages = (
  days: { payload: ClarityPayloadLike }[],
  key: ClarityProblemKey,
  limit = 5
): ClarityProblemPage[] => {
  const acc = new Map<string, { affected: number; sessions: number }>();
  for (const d of days) {
    for (const row of infos(d.payload.byUrl, key)) {
      const path = pathOf(row.Url);
      const sessions = num(row.sessionsCount) ?? 0;
      const pct = num(row.sessionsWithMetricPercentage) ?? 0;
      if (!path) continue;
      const a = acc.get(path) ?? { affected: 0, sessions: 0 };
      a.affected += (sessions * pct) / 100;
      a.sessions += sessions;
      acc.set(path, a);
    }
  }
  return [...acc]
    .map(([path, a]) => ({
      path,
      affected: Math.round(a.affected),
      sessions: a.sessions,
    }))
    .filter((p) => p.affected > 0)
    .sort((x, y) => y.affected - x.affected || y.sessions - x.sessions)
    .slice(0, limit);
};
