import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { FieldTrendChart } from './FieldTrendChart';
import { MemberResults, QualityOverview } from './QualityOverview';
import { RouteResults } from './RouteResults';
import { RumTrendChart } from './RumTrendChart';

import type { RumWindow } from '../api/getQualityDashboard';
import type { QualityRecord } from '@repo/quality/types';

it('로그인이 실패한 화면을 0초로 표시하지 않는다', () => {
  const html = renderToStaticMarkup(
    <MemberResults
      checks={[
        {
          name: 'feed',
          formFactor: 'mobile',
          samples: 3,
          readyMs: 1234,
          nextMs: 850,
        },
        { name: 'feed', formFactor: 'desktop', samples: 0, error: 'login' },
      ]}
    />
  );
  expect(html).toContain('1.23초');
  expect(html).toContain('0.85초');
  expect(html).toContain('로그인 실패');
  expect(html).not.toContain('0.00초');
});
it('회원 검사가 없던 과거 결과를 구분한다', () => {
  expect(renderToStaticMarkup(<MemberResults />)).toContain(
    '로그인 검사 결과가 없습니다'
  );
});
it('실사용 표본이 적으면 속도 대신 표본 부족을 알린다', () => {
  const rum = {
    windowDays: 28,
    routes: [
      {
        route: '/feed',
        summary: { count: 3, p75: 1870, confidence: 'too-few' },
      },
    ],
  } as unknown as RumWindow;
  const html = renderToStaticMarkup(<RouteResults rum={rum} />);
  expect(html).toContain('라운지');
  expect(html).toContain('표본 부족');
  expect(html).not.toContain('1.87초');
});

const sample = (performance: number, names = ['detail', 'bookinfo']) =>
  ({
    timestamp: '2026-12-14T00:00:00Z',
    pages: names.map((name) => ({ name, lighthouse: { performance } })),
    desktopPages: [{ name: 'detail', lighthouse: { performance: 90 } }],
    bundle: { totalFirstLoadKb: 243 },
    regressions: [],
  }) as unknown as QualityRecord;

it('동점 화면을 모두 강조하고 평균 등급과 직전 변화를 구분한다', () => {
  const html = renderToStaticMarkup(
    <QualityOverview record={sample(72)} previous={sample(71)} />
  );
  expect(html).toContain('<strong>서재 책 상세 · 공개 책 정보 72점</strong>');
  expect(html).toContain('개선 필요</span>');
  expect(html).toContain('양호</span>');
  expect(html).toContain('직전보다 1.0점 상승');
  expect(html).toContain('직전 대비 확정 회귀 없음');
});
it('대상이 다르면 평균 증감을 표시하지 않는다', () => {
  const html = renderToStaticMarkup(
    <QualityOverview
      record={sample(49)}
      previous={sample(80, ['detail', 'library'])}
    />
  );
  expect(html).toContain('낮음</span>');
  expect(html).not.toContain('점 하락');
});
it('실사용 차트는 접거나 박스로 둘러싸지 않고 표본이 적으면 판정을 보류한다', () => {
  const rum: RumWindow = {
    windowDays: 28,
    truncated: false,
    summaries: [],
    trendMetric: 'lcp',
    trend: [{ day: '2026-12-14', count: 12, p75: 2200 }],
  };
  const html = renderToStaticMarkup(
    <>
      <RumTrendChart rum={rum} />
      <FieldTrendChart rows={[]} />
    </>
  );
  expect(html).not.toMatch(/<details|rounded-|border-line/);
  expect(html).toContain('2.2초 · 참고용');
  expect(html).toContain('2.5초 이하');
  expect(html).toContain('주간 데이터가 없습니다');
  expect(renderToStaticMarkup(<RumTrendChart rum={null} />)).toContain(
    '불러오지 못했습니다'
  );
});
