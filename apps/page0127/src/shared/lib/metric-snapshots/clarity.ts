import 'server-only';

/**
 * Microsoft Clarity Data Export API — 무료, 프로젝트당 하루 10번, 최근 1~3일만.
 *
 * 응답 모양(2026-12-01 실제 호출로 확인):
 *   [{ metricName: 'Traffic' | 'DeadClickCount' | 'RageClickCount' | 'QuickbackClick' | 'ScrollDepth' | ...,
 *      information: [{ ...숫자들, Url? }] }]
 * dimension1=URL 을 주면 information 이 주소별 줄이 된다.
 *
 * 하루 두 번 부른다(전체 합계 1 + 주소별 1) — 한도 10번 중 2번.
 * 지표 이름·필드가 바뀌어도 수집은 깨지지 않게 원본을 그대로 돌려주고, 해석은 읽는 쪽(lib/clarity.ts)이 한다.
 */
const ENDPOINT =
  'https://www.clarity.ms/export-data/api/v1/project-live-insights';

export type ClarityPayload = {
  /** numOfDays=1 — 호출 시각 기준 최근 24시간 */
  totals: unknown;
  byUrl: unknown;
};

export class ClarityConfigError extends Error {}

const call = async (token: string, query: string): Promise<unknown> => {
  const res = await fetch(`${ENDPOINT}?${query}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    // 401 = 토큰 문제, 429 = 하루 10번을 넘김
    throw new Error(`Clarity 조회 실패 (${res.status}): ${await res.text()}`);
  }
  return res.json();
};

export async function fetchClarityDay(): Promise<ClarityPayload> {
  // NEXT_PUBLIC_ 이 아니다 — 서버(크론)만 읽는다
  const token = process.env.CLARITY_API_TOKEN;
  if (!token) throw new ClarityConfigError('CLARITY_API_TOKEN 없음');
  const totals = await call(token, 'numOfDays=1');
  const byUrl = await call(token, 'numOfDays=1&dimension1=URL');
  return { totals, byUrl };
}
