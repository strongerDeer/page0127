import { renderToReadableStream, renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';
import { maskPrivateBooks } from '@/entities/book/model/maskPrivateBook';

import { ReadingCalendar } from './ReadingCalendar';

const href = (book: { id: string }) => `/me/${book.id}`;

describe('ReadingCalendar', () => {
  it('이번 달 · 월 선택 · 완독 표지 · 요약', () => {
    const book = createTestBook({
      title: '모든 것이 되는 법',
      completed_date: '2026-10-13',
      page_count: 300,
    });
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[book]}
        year={2026}
        today='2026-10-13'
        isOwner={false}
        bookHref={href}
      />
    );
    expect(html).toContain('2026년 10월');
    expect(html).toContain('2026년 10월 달 선택');
    expect(html).toContain('aria-label="10월 13 일, 오늘, 1권 완독"');
    // 요약은 "10월 <b>1권</b> 완독 · 300쪽" — 굵은 글씨 태그 때문에 나눠서 본다
    expect(html).toContain('>1권</b> 완독 · 300쪽');
  });

  it('한 해에 다시 읽은 책이 있으면 달력과 월 그래프의 단위 차이를 설명한다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        year={2026}
        today='2026-10-13'
        isOwner
        bookHref={href}
        annualBookCount={1}
        books={['2026-10-01', '2026-10-10'].map((completed_date) =>
          createTestBook({ id: completed_date, completed_date })
        )}
      />
    );
    expect(html).toContain('>2회</b> 완독');
    expect(html).toContain('마지막으로 읽은 달에 한 번만');
  });

  it('shows the monthly page total without a private cover or details link', () => {
    const books = maskPrivateBooks(
      [
        createTestBook({
          completed_date: '2026-10-13',
          title: '숨긴 제목',
          page_count: 240,
        }),
      ],
      'reader'
    );
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={books}
        pagesByMonth={{ '2026-10': 240, '2026-11': 700 }}
        year={2026}
        today='2026-10-13'
        isOwner={false}
        bookHref={href}
      />
    );

    expect(html).toContain('>1권</b> 완독 · 240쪽');
    expect(html).toContain('aria-label="10월 13 일, 오늘, 1권 완독"');
    expect(html).toContain('비공개 도서');
    expect(html).not.toContain('/me/private-0');
    expect(html).not.toContain('숨긴 제목');
    expect(html.match(/240쪽/g)).toHaveLength(1);
  });

  it('view 를 주면 그 달을 그린다 — 부모가 상태를 들고 있는 제어 모드', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[createTestBook({ completed_date: '2026-03-05' })]}
        year={2026}
        today='2026-10-13'
        isOwner={false}
        bookHref={href}
        view={{ year: 2026, month: 3 }}
        onViewChange={() => {}}
      />
    );
    expect(html).toContain('2026년 3월');
    expect(html).toContain('aria-label="2026년 3월 달 선택"');
  });

  it('initialMonth 가 오면 그 달로 연다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[createTestBook({ completed_date: '2026-10-13' })]}
        year={2026}
        today='2026-10-13'
        isOwner={false}
        bookHref={href}
        initialMonth={5}
      />
    );
    expect(html).toContain('2026년 5월');
  });

  it('주인 화면의 비공개 책은 반투명이고 완독에 함께 세며 그중 권수를 따로 적는다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[
          createTestBook({ completed_date: '2026-10-05', is_public: false }),
        ]}
        year={2026}
        today='2026-10-13'
        isOwner
        bookHref={href}
      />
    );
    expect(html).toContain('opacity-50');
    expect(html).toContain('>1권</b> 완독 · 100쪽 · 그중 나만 보기 1권');
  });

  it('방문자 화면에는 비공개 권수 문구가 없다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[createTestBook({ completed_date: '2026-10-05' })]}
        year={2026}
        today='2026-10-13'
        isOwner={false}
        bookHref={href}
      />
    );
    expect(html).not.toContain('비공개');
  });

  it('지난해 탭이면 그 해 마지막 완독 달로 연다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[createTestBook({ completed_date: '2025-11-29' })]}
        year={2025}
        today='2026-10-13'
        isOwner={false}
        bookHref={href}
      />
    );
    expect(html).toContain('2025년 11월');
  });
});

describe('ReadingCalendar · 읽는 중', () => {
  it('시작일 표지와 읽기 시작 문구를 통계에서 제외한다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[
          createTestBook({ status: 'reading', start_date: '2026-10-08' }),
        ]}
        year={2026}
        today='2026-10-22'
        isOwner={false}
        bookHref={href}
      />
    );
    expect(html).not.toContain('aria-label="10월 8 일, 1권 읽기 시작"');
    expect(html).not.toContain('dashed');
  });
});

describe('ReadingCalendar · 그날 패널 (B안)', () => {
  const sentence = {
    draw_date: '2026-10-12',
    sentence_id: 's1',
    text: '어제 펼친 문장',
    book_title: '어제의 책',
    author: null,
    translator: null,
    page: null,
    isbn: null,
    cover_image: null,
  };

  it('오늘은 표시만 하고 월 요약과 아래 칸(footerSlot)부터 그린다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[]}
        year={2026}
        today='2026-10-13'
        isOwner
        bookHref={href}
        todaySlot={<p>오늘의 문장 펼치기</p>}
        footerSlot={<p>내가 모은 문장 한 줄</p>}
      />
    );
    expect(html).toContain('10월 한눈에');
    expect(html).not.toContain('오늘의 문장 펼치기');
    expect(html).toContain('내가 모은 문장 한 줄');
    // 책이 없어도 오늘 칸은 누를 수 있다(펼치기 자리). 오늘은 선택과 따로 aria-current로 알린다
    expect(html).toMatch(
      /<button type="button" aria-pressed="false" aria-current="date" aria-label="10월 13 일, 오늘"/
    );
  });

  it('문장을 펼친 지난날은 책갈피를 꽂고 누를 수 있다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[]}
        year={2026}
        today='2026-10-13'
        isOwner
        bookHref={href}
        sentenceDraws={[sentence]}
      />
    );
    expect(html).toContain('aria-label="10월 12 일, 오늘의 문장"');
  });

  it('주인의 빈 달도 오늘 상세부터 열리지 않는다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[]}
        year={2026}
        today='2026-10-13'
        isOwner
        bookHref={href}
      />
    );
    expect(html).toContain('10월 한눈에');
    expect(html).not.toContain('오늘은 아직 기록이 없어요.');
  });

  it('방문자는 오늘 칸 대신 "이 달 한눈에"부터 — 기록하는 법 안내도 없다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[]}
        year={2026}
        today='2026-10-13'
        isOwner={false}
        bookHref={href}
      />
    );
    expect(html).not.toContain('오늘은 아직 기록이 없어요.');
    expect(html).toContain('10월 한눈에');
    expect(html).toContain('이 달에 완독한 책이 없어요');
    expect(html).not.toContain('표지가 꽂혀요');
    // 빈 오늘 칸은 방문자에게 눌리지 않는다
    expect(html).toMatch(/disabled=""[^>]*aria-current="date"/);
  });

  it('방문자에게 저장한 문장 수와 뽑기 횟수를 구분해 표시하고 기록이 없는 달에는 숨긴다', async () => {
    const render = async (counts: Record<string, number>) => {
      const stream = await renderToReadableStream(
        <ReadingCalendar
          books={[]}
          year={2026}
          today='2026-10-13'
          isOwner={false}
          bookHref={href}
          sentenceMonthCounts={Promise.resolve(
            Object.fromEntries(
              Object.entries(counts).map(([m, n]) => [
                m,
                { saved: n, drawn: 3 },
              ])
            )
          )}
        />
      );
      await stream.allReady;
      return (await new Response(stream).text()).replaceAll('<!-- -->', '');
    };
    const html = await render({ '2026-10': 5 });
    expect(html).toContain('10월에 저장한 문장 <b>5개</b>');
    expect(html).toContain('오늘의 문장 뽑기 <b>3회</b>');
    expect(await render({ '2026-09': 2 })).not.toContain('저장한 문장');
  });

  it('주인의 첫 화면에서 완독 책은 월 목록에, 한줄평은 날짜 선택 뒤에만 보인다', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[
          createTestBook({
            id: 'a',
            title: '오늘 끝낸 책',
            completed_date: '2026-10-13',
            one_line_review: '마지막 장이 오래 남는다',
          }),
        ]}
        year={2026}
        today='2026-10-13'
        isOwner
        bookHref={href}
      />
    );
    expect(html).toContain('오늘 끝낸 책');
    expect(html).not.toContain('마지막 장이 오래 남는다');
  });

  it('날짜를 안 고른 달은 "이 달 요약" — 완독·읽기 시작 권수와 완독한 책', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[
          createTestBook({
            id: 'a',
            title: '첫 책',
            completed_date: '2026-03-05',
            rating: 4,
          }),
          createTestBook({
            id: 'b',
            title: '둘째 책',
            completed_date: '2026-03-20',
          }),
        ]}
        year={2026}
        today='2026-10-13'
        isOwner={false}
        bookHref={href}
        initialMonth={3}
      />
    );
    expect(html).toContain('3월 한눈에');
    expect(html).toContain('이 달 완독한 책');
    expect(html).toContain('첫 책');
    expect(html).toContain('5일 · 4점');
    expect(html).not.toContain('이 달에 완독한 책이 없어요');
  });

  it('완독이 네 권까지만 있으면 모두 표시하고, 다섯 권부터 전체 목록을 연다', () => {
    const render = (count: number) =>
      renderToStaticMarkup(
        <ReadingCalendar
          books={Array.from({ length: count }, (_, i) =>
            createTestBook({
              id: 'b' + i,
              title: '책 ' + i,
              completed_date: '2026-03-0' + (i + 1),
            })
          )}
          year={2026}
          today='2026-03-31'
          isOwner
          bookHref={href}
        />
      );
    expect(render(4)).not.toContain('전체 4권 보기');
    expect(render(4)).toContain('href="/me/b0"');
    const five = render(5);
    expect(five).toContain('전체 5권 보기');
    expect(five).not.toContain('href="/me/b0"');
    expect(five).toContain('href="/me/b4"');
  });

  it('기록이 없는 달은 패널 가운데에 빈 상태', () => {
    const html = renderToStaticMarkup(
      <ReadingCalendar
        books={[]}
        year={2026}
        today='2026-10-13'
        isOwner={false}
        bookHref={href}
        initialMonth={2}
      />
    );
    expect(html).toContain('2월 한눈에');
    expect(html).toContain('이 달에 완독한 책이 없어요');
  });
});

it('모은 문장만 있는 날은 선택 전 주인에게만 개수를 알린다', () => {
  const render = (isOwner: boolean) =>
    renderToStaticMarkup(
      <ReadingCalendar
        books={[]}
        year={2026}
        today='2026-10-13'
        isOwner={isOwner}
        bookHref={href}
        savedCounts={{ '2026-10-13': 2 }}
        notesPath='/reader?section=notes'
      />
    );
  expect(render(true)).not.toContain(
    'section=notes&amp;date=2026-10-13#library-tabs'
  );
  expect(render(true)).toContain('모은 문장 2개');
  expect(render(false)).not.toContain('모은 문장 2개');
});
