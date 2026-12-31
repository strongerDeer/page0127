import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it, onTestFinished, vi } from 'vitest';

import { BookCalendarMonth } from '@/features/book-calendar';

import { HomeJournal } from './HomeJournal';

import type { BookEventRow } from '@/entities/book-calendar';
import type { StorySummary } from '@/entities/story';

const home = (
  username: string | null,
  demo = false,
  events: BookEventRow[] = []
) =>
  renderToStaticMarkup(
    <HomeJournal
      username={username}
      demo={demo}
      events={events}
      covers={[]}
      stories={[]}
      shelf={null}
    />
  );

it('홈의 각 일정은 다가오는 일정의 해당 행으로, 전체 일정은 월 달력으로 연결한다', () => {
  vi.setSystemTime(new Date('2026-12-31T08:00:00Z'));
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const exhibition: BookEventRow = {
    id: 'winter-exhibition',
    kind: 'exhibition',
    title: '겨울 전시',
    summary: '',
    place: null,
    link_url: null,
    starts_on: '2026-12-20',
    ends_on: '2027-01-10',
    repeats_yearly: false,
    early_bird_starts_on: null,
    early_bird_ends_on: null,
    ticket_starts_on: null,
    ticket_ends_on: null,
    ticket_url: null,
    price_note: null,
    is_published: true,
    poster_url: null,
  };
  const events = [
    exhibition,
    { ...exhibition, id: 'same-day-exhibition', title: '같은 날 다른 전시' },
  ];
  const markup = home(null, false, events);
  const links = [...markup.matchAll(/href="\/book-calendar\?v=list#([^"]+)"/g)];
  expect(links.map(([, id]) => id).sort()).toEqual([
    'event-same-day-exhibition-period-2026-12-20',
    'event-winter-exhibition-period-2026-12-20',
  ]);
  expect(markup).toMatch(/href="\/book-calendar">전체 일정/);

  const list = renderToStaticMarkup(
    <BookCalendarMonth
      events={events}
      reviews={{}}
      month='2026-12'
      today='2026-12-31'
      filter='all'
      view='list'
      holidays={{}}
    />
  );
  for (const [, id] of links) {
    expect(list).toContain(`id="${id}"`);
  }
});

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

it.each([
  [1200, 630, 'calc(81vw - 64px), 358px'],
  [1200, 1500, 'calc(34vw - 27px), 150px'],
])(
  '대표 이미지 %i×%i는 잘리기 전 너비를 요청하고 목록 크기는 유지한다',
  (width, height, sizes) => {
    const story: StorySummary = {
      id: '1',
      slug: 'year',
      kind: 'info',
      bookId: null,
      bookIsbn: null,
      characterNames: [],
      bookTitle: '',
      author: '',
      title: '올해의 독서',
      description: '기록',
      rating: 0,
      mapImage: null,
      mapCards: [],
      shareImage: null,
      coverImage: { src: '/images/stories/year.webp', width, height, alt: '' },
      coverPosition: '50% 50%',
      leadStat: null,
      publishedAt: '2026-12-31T00:00:00Z',
      updatedAt: '2026-12-31T00:00:00Z',
    };
    const html = renderToStaticMarkup(
      <HomeJournal
        username={null}
        demo={false}
        events={[]}
        covers={[]}
        stories={[story, { ...story, id: '2', slug: 'month' }]}
        shelf={null}
      />
    );
    expect(html).toContain(`sizes="(max-width: 759px) ${sizes}"`);
    expect(html).toContain('sizes="(max-width:640px) 112px, 168px"');
  }
);

it('비회원에게만 내 서재 만들기와 케미 점수 예시를 보여 준다', () => {
  const activities = (user: string | null) =>
    home(user).split('내 책으로 즐기기')[1].split('</section>')[0];
  const guest = activities(null);
  expect(guest).toContain('href="/login?redirect=%2Fdashboard"');
  expect(guest).toContain('내 서재에서 시작하기');
  expect(guest).toContain('href="/login?redirect=%2Fbooks%2Fadd"');
  expect(guest).toContain('내 서재 만들기');
  expect(guest).toContain('점수 예시');
  expect(guest).toContain('87점');
  const reader = activities('reader');
  expect(reader).toContain('href="/reader?year=wishlist"');
  expect(reader).toContain('내 서재에서 빙고 찾기');
  expect(reader).not.toMatch(/점수 예시|87점|내 서재 만들기|href="\/login/);
  for (const block of [guest, reader]) {
    expect(block).toContain('href="/page0127/compatibility"');
    expect(block).toContain('공식 서재와 케미 보기');
    expect(block).toContain('BINGO!');
  }
});
