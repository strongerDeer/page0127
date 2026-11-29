import {
  MAIN_CATEGORIES,
  type MainCategory,
} from '@/shared/lib/categoryMapper';

import type {
  AutobiographyFacts,
  FactBook,
  ReadingAutobiography,
  YearFacts,
} from '@/entities/autobiography/model/types';
import type { ReactNode } from 'react';

/**
 * 독서 자서전 화면 (서버 컴포넌트에서 그대로 그린다 — 상태가 없다)
 *
 * 숫자(칩·막대·책 목록)는 전부 facts(코드가 센 장부)에서, 글은 content(AI)에서 가져온다.
 * AI 글 안의 숫자와 화면 숫자가 다르면 화면 숫자가 맞다 — 그래서 숫자를 화면이 따로 그린다.
 */

/** 분야마다 늘 같은 색 — 해가 바뀌어도 '소설'은 같은 색이어야 막대끼리 비교된다 */
const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-7)',
] as const;
const categoryColor = (category: MainCategory): string =>
  category === '기타'
    ? 'var(--line)'
    : CHART_COLORS[MAIN_CATEGORIES.indexOf(category) % CHART_COLORS.length];

const Chip = ({ children }: { children: ReactNode }) => (
  <span className='whitespace-nowrap rounded-full border border-line bg-card px-3 py-0.5 text-xs text-text-body'>
    {children}
  </span>
);

const SegmentBar = ({ year }: { year: YearFacts }) => (
  <div className='flex h-2.5 gap-0.5 overflow-hidden rounded-full' aria-hidden>
    {year.categories.map((c) => (
      <i
        key={c.category}
        className='block h-full min-w-0.5'
        style={{ width: `${c.share}%`, background: categoryColor(c.category) }}
      />
    ))}
  </div>
);

const bookLabel = (book: FactBook, facts: AutobiographyFacts): string => {
  if (book.readingNumber > 1) {
    const arc = facts.rereads.find((r) =>
      r.readings.some((reading) => reading.key === book.key)
    );
    const ratings = arc?.readings
      .slice(0, book.readingNumber)
      .map((r) => r.rating ?? '–');
    if (ratings) return `${ratings.join(' → ')}점`;
  }
  if (book.isLifeBook) return '인생책';
  return book.rating === null ? '' : `${book.rating}점`;
};

type AutobiographyViewProps = {
  autobiography: ReadingAutobiography;
  /** 머리 오른쪽(다시 쓰기 버튼 자리) */
  actions?: ReactNode;
};

export const AutobiographyView = ({
  autobiography,
  actions,
}: AutobiographyViewProps) => {
  const { facts, content } = autobiography;
  const byKey = new Map(facts.books.map((book) => [book.key, book]));
  const yearFacts = new Map(facts.years.map((y) => [y.year, y]));
  const notes = new Map(content.authorNotes.map((n) => [n.author, n.note]));
  // 범례는 실제로 나온 분야만, 전체에서 많은 순
  const legend = [
    ...facts.years
      .flatMap((y) => y.categories)
      .reduce(
        (sum, c) => sum.set(c.category, (sum.get(c.category) ?? 0) + c.count),
        new Map<MainCategory, number>()
      )
      .entries(),
  ].sort((a, b) => b[1] - a[1]);

  return (
    <article className='mx-auto flex max-w-[680px] flex-col gap-16 pb-20'>
      <header className='flex flex-col gap-3.5 pt-6'>
        <div className='flex items-start justify-between gap-4'>
          <span className='text-xs tracking-wide text-text-subtle'>
            독서 자서전 · {facts.fromYear}년 ~ {facts.toYear}년 ·{' '}
            {autobiography.edition_year}년판
          </span>
          {actions}
        </div>
        <h1 className='text-balance font-serif text-3xl font-bold leading-snug text-text-strong md:text-4xl'>
          {content.title}
        </h1>
        <p className='text-lg leading-relaxed text-text-body'>{content.lead}</p>
        <p className='text-sm text-text-subtle'>
          끝까지 읽은 책 {facts.totalCount}권
          {facts.undatedCount > 0 &&
            ` · 언제 읽었는지 모르는 ${facts.undatedCount}권은 장에 넣지 않았어요`}
        </p>
      </header>

      <section aria-labelledby='at-a-glance'>
        <h2
          id='at-a-glance'
          className='mb-3.5 text-xs font-bold tracking-wide text-text-subtle'
        >
          {facts.years.length}년을 한눈에
        </h2>
        <div className='grid grid-cols-2 gap-2.5 sm:grid-cols-4'>
          {facts.years.map((year) => (
            <div
              key={year.year}
              className='flex min-w-0 flex-col gap-2.5 rounded-xl border border-line bg-card px-3 pb-3 pt-3.5'
            >
              <span className='text-xs text-text-subtle'>{year.year}</span>
              <span className='text-2xl font-bold tabular-nums leading-none text-text-strong'>
                {year.count}
                <small className='ml-0.5 text-sm font-medium text-text-subtle'>
                  권
                </small>
              </span>
              <SegmentBar year={year} />
              <span className='text-xs text-text-subtle'>
                {year.fiveShare === null
                  ? '별점 없음'
                  : `5점 ${year.fiveShare}%`}
              </span>
            </div>
          ))}
        </div>
        <ul className='mt-3 flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-text-subtle'>
          {legend.map(([category]) => (
            <li key={category} className='inline-flex items-center gap-1.5'>
              <i
                className='block h-2 w-2 rounded-sm'
                style={{ background: categoryColor(category) }}
                aria-hidden
              />
              {category}
            </li>
          ))}
        </ul>
      </section>

      {content.chapters.map((chapter, index) => {
        const year = yearFacts.get(chapter.year);
        if (!year) return null;
        const books = facts.books.filter((b) => b.year === chapter.year);
        const turning = chapter.turningPointKey
          ? byKey.get(chapter.turningPointKey)
          : undefined;
        // 인용은 코드가 고른다 — 그해 마지막 한줄평(가장 최근의 생각)
        const quote = [...books].reverse().find((b) => b.review);
        const highlights = year.highlightKeys
          .map((key) => byKey.get(key))
          .filter((b): b is FactBook => Boolean(b))
          .concat(books.filter((b) => b.readingNumber > 1))
          .filter((b, i, list) => list.indexOf(b) === i)
          .slice(0, 6);
        const top = year.categories[0];

        return (
          <section
            key={chapter.year}
            className='flex flex-col gap-4.5'
            aria-labelledby={`chapter-${chapter.year}`}
          >
            <span className='font-serif text-xs tracking-widest text-text-subtle'>
              제{index + 1}장 · {chapter.year}
            </span>
            <h2
              id={`chapter-${chapter.year}`}
              className='text-balance font-serif text-2xl font-bold leading-snug text-text-strong md:text-[28px]'
            >
              {chapter.title}
            </h2>
            <div className='flex flex-wrap gap-2'>
              <Chip>
                <b className='tabular-nums text-text-strong'>{year.count}</b>권
              </Chip>
              {top && (
                <Chip>
                  {top.category}{' '}
                  <b className='tabular-nums text-text-strong'>{top.count}</b>권
                </Chip>
              )}
              {year.fiveShare !== null && (
                <Chip>
                  5점{' '}
                  <b className='tabular-nums text-text-strong'>
                    {year.fiveShare}%
                  </b>
                </Chip>
              )}
              {year.lifeBookCount > 0 && (
                <Chip>
                  인생책{' '}
                  <b className='tabular-nums text-text-strong'>
                    {year.lifeBookCount}
                  </b>
                  권
                </Chip>
              )}
              {year.rereadCount > 0 && (
                <Chip>
                  다시 읽기{' '}
                  <b className='tabular-nums text-text-strong'>
                    {year.rereadCount}
                  </b>
                  권
                </Chip>
              )}
              {year.reviewCount > 0 && (
                <Chip>
                  한줄평{' '}
                  <b className='tabular-nums text-text-strong'>
                    {year.reviewCount}
                  </b>
                  개
                </Chip>
              )}
            </div>
            <div className='flex flex-col gap-3.5 font-serif text-[16.5px] leading-[1.9] text-text-body'>
              {chapter.paragraphs.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>
            {quote?.review && (
              <blockquote className='rounded-xl border border-line bg-card px-3.5 py-3 font-serif text-[15px] text-text-strong'>
                {quote.review}
                <small className='mt-1 block font-sans text-xs text-text-subtle'>
                  『{quote.title}』에 남긴 한줄평
                  {quote.monthDay && ` · ${quote.monthDay}`}
                </small>
              </blockquote>
            )}
            {turning && (
              <div className='border-l-[3px] border-mint py-0.5 pl-3.5 text-[14.5px] text-text-body'>
                <span className='block text-xs text-text-subtle'>
                  이 장의 전환점
                </span>
                <b className='text-text-strong'>{turning.title}</b>
                {turning.monthDay && ` (${turning.monthDay})`}
                {chapter.turningPointNote && ` — ${chapter.turningPointNote}`}
              </div>
            )}
            {highlights.length > 0 && (
              <ul className='flex flex-col border-t border-line'>
                {highlights.map((book) => (
                  <li
                    key={book.key}
                    className='grid grid-cols-[auto_1fr_auto] items-baseline gap-2.5 border-b border-line-soft py-2 text-sm'
                  >
                    <span className='whitespace-nowrap text-xs tabular-nums text-text-subtle'>
                      {book.monthDay ?? '—'}
                    </span>
                    <span className='min-w-0 font-semibold text-text-strong'>
                      {book.title}
                      {book.readingNumber > 1 && ` (${book.readingNumber}회독)`}
                      {book.author && (
                        <span className='ml-1.5 text-xs font-normal text-text-subtle'>
                          {book.author}
                        </span>
                      )}
                    </span>
                    <span className='whitespace-nowrap text-xs font-bold text-primary'>
                      {bookLabel(book, facts)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {facts.authors.length > 0 && (
        <section aria-labelledby='authors'>
          <h2
            id='authors'
            className='mb-3.5 text-xs font-bold tracking-wide text-text-subtle'
          >
            되풀이해 찾은 작가
          </h2>
          <ul className='flex flex-col border-t border-line'>
            {facts.authors.map((arc) => (
              <li
                key={arc.author}
                className='grid gap-0.5 border-b border-line-soft py-3 text-sm sm:grid-cols-[110px_1fr] sm:gap-3'
              >
                <span className='font-bold text-text-strong'>{arc.author}</span>
                <span className='text-text-body'>
                  {notes.get(arc.author) ??
                    `별점 ${arc.books.map((b) => b.rating ?? '–').join(' → ')}`}
                  <span className='block text-xs text-text-subtle'>
                    {arc.books.map((b) => `${b.title}(${b.year})`).join(' · ')}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {content.closing && (
        <p className='py-2 text-center font-serif text-lg leading-relaxed text-text-strong'>
          {content.closing}
        </p>
      )}

      <p className='text-xs leading-relaxed text-text-subtle'>
        숫자는 page0127.이 기록을 직접 센 값이고, 글은 AI가 그 숫자를 보고
        썼어요. 왜 그 책을 골랐는지는 기록에 없어서, 글의 해석은 실제 사정과
        다를 수 있어요.
      </p>
    </article>
  );
};
