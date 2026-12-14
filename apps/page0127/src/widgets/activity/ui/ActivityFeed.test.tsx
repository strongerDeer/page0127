import { renderToStaticMarkup } from 'react-dom/server';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';

import { ActivityFeed } from './ActivityFeed';

import type { Activity } from '@/entities/activity';
vi.mock('./ActivityCard', () => ({
  ActivityCard: ({ activity }: { activity: Activity }) => (
    <article>{activity.id}</article>
  ),
}));
const render = (firstPage?: Activity[]) => {
  const client = new QueryClient();
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <ActivityFeed userId='reader' firstPage={firstPage} />
    </QueryClientProvider>
  );
};
it('서버 응답에 실제 기록을 포함하고 전체 목록은 가상화한다', () => {
  const html = render(
    Array.from({ length: 20 }, (_, i) => ({ id: 'row-' + i }) as Activity)
  );
  expect(html).toContain('row-0');
  expect(html).toContain('data-activity-count="20"');
  expect(html).not.toContain('row-19');
});
it('조회 실패와 빈 목록을 구분한다', () => {
  expect(render([])).toContain('팔로우한 사람이');
  expect(render()).not.toContain('팔로우한 사람이');
});

it('스크롤이 먼저 복원돼도 첫 렌더는 서버와 같은 카드로 시작한다', () => {
  const rows = Array.from(
    { length: 20 },
    (_, i) => ({ id: 'row-' + i }) as Activity
  );
  const html = render(rows);
  expect(html).toContain('다음 기록 보기');
  try {
    vi.stubGlobal('window', { scrollY: 4500 });
    vi.stubGlobal('document', {});
    expect(render(rows)).toBe(html);
  } finally {
    vi.unstubAllGlobals();
  }
});
