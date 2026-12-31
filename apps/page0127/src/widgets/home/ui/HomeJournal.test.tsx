import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { HomeJournal } from './HomeJournal';

const home = (username: string | null, demo = false) =>
  renderToStaticMarkup(
    <HomeJournal
      username={username}
      demo={demo}
      events={[]}
      covers={[]}
      stories={[]}
      shelf={null}
    />
  );

it('회원의 문장 노트와 빙고판으로 연결하고 오늘의 햇살은 노출하지 않는다', () => {
  const markup = home('reader');
  expect(markup).toContain('href="/reader/quotes"');
  expect(markup).toContain('href="/reader?year=wishlist"');
  expect(markup).toContain('href="/page0127/compatibility"');
  expect(markup).not.toContain('오늘의 햇살');
});
it('비회원은 개인 노트를 보지 않고 체험 계정과 공식 계정에는 만들 수 없는 빙고판을 제안하지 않는다', () => {
  expect(home(null)).not.toMatch(/문장 노트|오늘의 햇살|\/quotes|\/null/);
  expect(home('reader', true)).not.toContain('내 책으로 빙고');
  expect(home('page0127')).not.toContain('?year=wishlist');
});
