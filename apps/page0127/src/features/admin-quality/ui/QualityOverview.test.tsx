import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { MemberResults, RouteResults } from './QualityOverview';

import type { RumWindow } from '../api/getQualityDashboard';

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
