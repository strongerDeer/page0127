import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { CostDashboard } from './CostDashboard';

import type { AiCostsResult } from '../api/getAiCosts';
import type { CostSummary } from '../api/getCostSummary';

// 운영 앱 기록: 취향 분석 1회 $0.04
const summary: CostSummary = {
  monthTotalCents: 4,
  daily: [{ date: '2026-10-05', cents: 4 }],
  byFeature: {
    taste: { cents: 4, count: 1 },
    compatibility: { cents: 0, count: 0 },
  },
  topUsers: [],
};

const actual = (totalCents: number): AiCostsResult => ({
  ok: true,
  costs: {
    totalCents,
    daily: [
      { date: '2026-10-05', cents: 4 },
      { date: '2026-10-18', cents: totalCents - 4 },
    ],
  },
});

describe('CostDashboard', () => {
  it('예산은 앱 기록 기준이고 Claude 조직 청구는 별도로 표시한다', () => {
    const html = renderToStaticMarkup(
      <CostDashboard summary={summary} actual={actual(7)} />
    );
    expect(html).toContain('실제 청구 (로컬·운영·테스트 합산)');
    expect(html).toContain('$0.07');
    expect(html).toContain('$0.04');
    expect(html).toContain('OpenAI 사용량 확인');
    expect(html).not.toContain('그 밖(로컬·테스트 등)');
    // 일별은 둘을 나란히 — 10/18 로컬 테스트일(실제 청구만)과 10/05 운영 기록이 함께 보인다
    expect(html).toContain('2026-10-18');
    expect(html).toContain('운영 앱 기록</th>');
  });

  it('실제 청구에 아직 없는 날의 운영 기록도 일별에 보인다', () => {
    const html = renderToStaticMarkup(
      <CostDashboard
        summary={{
          ...summary,
          daily: [...summary.daily, { date: '2026-10-25', cents: 4 }],
        }}
        actual={actual(7)}
      />
    );
    expect(html).toContain('2026-10-25');
  });

  it('관리자 키가 없으면 앱 기록이라고만 알리고 실제 청구는 Console 로 안내한다', () => {
    const html = renderToStaticMarkup(
      <CostDashboard
        summary={summary}
        actual={{ ok: false, failure: { kind: 'no-key' } }}
      />
    );
    expect(html).toContain('운영 앱 기록');
    expect(html).toContain('$0.04');
    expect(html).toContain('로컬·테스트까지 합친 Claude 실제 청구액은');
    expect(html).toContain('https://platform.claude.com/cost?range=mtd');
    // 개인 계정은 관리자 키를 못 만든다 — 설정이 빠진 것처럼 읽히면 안 된다
    expect(html).not.toContain('ANTHROPIC_ADMIN_KEY');
    expect(html).not.toContain('실제 청구 (로컬·운영·테스트 합산)');
  });

  it('권한 오류도 같은 안내 — 개인 계정 키는 비용 API 권한이 없다', () => {
    const html = renderToStaticMarkup(
      <CostDashboard
        summary={summary}
        actual={{ ok: false, failure: { kind: 'forbidden' } }}
      />
    );
    expect(html).toContain('로컬·테스트까지 합친 Claude 실제 청구액은');
    expect(html).not.toContain('sk-ant-admin');
  });
});
