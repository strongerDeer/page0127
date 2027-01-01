'use client';

import { type ReactNode, useState, useTransition } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { BookCover } from '@repo/ui';
import {
  ChevronDown,
  NotebookPen,
  Pencil,
  Plus,
  Sun,
  Underline,
} from 'lucide-react';

import { toKstDateKey } from '@/shared/lib/date';

import {
  buildSpecialDraws,
  type DailySentence,
} from '@/entities/daily-sentence';

import { SentenceDayIcon } from '@/features/daily-sentence';

import type { BookQuote, QuoteShelfGroup } from '@/entities/quote';
import type {
  addQuoteAction,
  saveNoteAction,
  updateQuoteAction,
} from '@/features/book-quote/api/quoteActions';

export type Annotation = {
  draw_date: string;
  note_memo: string;
  underline_days: string[];
};
type Props = {
  saveNoteAction: typeof saveNoteAction;
  addQuoteAction: typeof addQuoteAction;
  updateQuoteAction: typeof updateQuoteAction;
  owner: string;
  username: string;
  today: string;
  groups: QuoteShelfGroup[];
  draws: DailySentence[];
  annotations: Annotation[];
  books: { isbn: string; title: string }[];
  initialDaily: boolean;
  initialDate?: string;
  todaySlot?: ReactNode;
};
const field = 'w-full rounded-xl border border-line bg-card px-3 py-2 text-sm';
const action =
  'inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-accent';
const dateOf = (q: BookQuote) => toKstDateKey(new Date(q.created_at));
export function sunshine(
  groups: QuoteShelfGroup[],
  today: string,
  books: Props['books']
) {
  const eligible = new Set(books.map((b) => b.isbn));
  const lines = groups.flatMap((g) =>
    eligible.has(g.isbn)
      ? g.quotes.filter((q) => !q.source_draw_date).map((q) => ({ q, g }))
      : []
  );
  const previous = String(Number(today.slice(0, 4)) - 1) + today.slice(4);
  const anniversary = lines.filter(({ q }) => dateOf(q) === previous);
  const past = lines.filter(({ q }) => dateOf(q) < today);
  const pool = anniversary.length ? anniversary : past.length ? past : lines;
  return pool.length
    ? {
        ...pool[Math.floor(Date.parse(today) / 86400000) % pool.length],
        anniversary: !!anniversary.length,
      }
    : null;
}

export const Notebook = ({
  saveNoteAction,
  addQuoteAction,
  updateQuoteAction,
  owner,
  username,
  today,
  groups,
  draws,
  annotations,
  books,
  initialDaily,
  initialDate,
  todaySlot,
}: Props) => {
  const [date, setDate] = useState(initialDate);
  const [daily, setDaily] = useState(initialDaily);
  const [search, setSearch] = useState('');
  const [pageOrder, setPageOrder] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [active, setActive] = useState('');
  const [editor, setEditor] = useState('');
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const router = useRouter();
  const term = search.trim().toLocaleLowerCase();
  const matches = (s: string) => s.toLocaleLowerCase().includes(term);
  const lines = groups.flatMap((g) => g.quotes);
  const special = buildSpecialDraws(draws);
  const sun = sunshine(groups, today, books);
  const notes = new Map(annotations.map((a) => [a.draw_date, a]));
  const sources = new Map(draws.map((d) => [d.draw_date, d]));
  const saved = (d: DailySentence) =>
    lines.find(
      (q) =>
        q.id === d.sentence_id ||
        q.source_draw_date === d.draw_date ||
        (q.text === d.text &&
          (q.isbn === d.isbn ||
            groups.some(
              (g) => g.isbn === q.isbn && g.book?.title === d.book_title
            )))
    );
  const meta = (q: BookQuote) =>
    q.source_draw_date ? notes.get(q.source_draw_date) : q;
  const title = (g: QuoteShelfGroup) =>
    g.book?.title ??
    sources.get(
      g.quotes.find((q) => q.source_draw_date)?.source_draw_date ?? ''
    )?.book_title ??
    '지운 책';
  const list = groups
    .map((g) => ({
      ...g,
      quotes: g.quotes
        .filter(
          (q) =>
            (!date || dateOf(q) === date) &&
            (matches(title(g)) ||
              matches(q.text) ||
              matches(meta(q)?.note_memo ?? ''))
        )
        .sort((a, b) =>
          pageOrder ? (a.page ?? Infinity) - (b.page ?? Infinity) : 0
        ),
    }))
    .filter((g) => g.quotes.length);
  function select(key: string) {
    setActive(key === active ? '' : key);
    setEditor('');
    setError('');
  }
  function reveal(q: BookQuote) {
    setDate(undefined);
    setDaily(false);
    setSearch('');
    setActive(q.id);
    setExpanded({ ...expanded, [q.isbn]: true });
    setEditor('');
    requestAnimationFrame(() =>
      document.getElementById('line-' + q.id)?.focus()
    );
  }
  function submit(form: FormData, mode: 'note' | 'edit' | 'add' = 'note') {
    if (busy) return;
    form.set('owner', owner);
    start(async () => {
      setError('');
      try {
        const result = await (
          mode === 'note'
            ? saveNoteAction
            : mode === 'edit'
              ? updateQuoteAction
              : addQuoteAction
        )(form);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        if (mode === 'add') {
          setExpanded({ ...expanded, [String(form.get('isbn'))]: true });
          setSearch('');
          setDate(undefined);
          setDaily(false);
        }
        setEditor('');
        router.refresh();
      } catch {
        setError('저장하지 못했어요. 다시 시도해 주세요.');
      }
    });
  }
  function editForm(q?: BookQuote, group?: QuoteShelfGroup) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget), q ? 'edit' : 'add');
        }}
        className='my-3 space-y-2'
      >
        {q ? (
          <input type='hidden' name='id' value={q.id} />
        ) : group ? (
          <input type='hidden' name='isbn' value={group.isbn} />
        ) : (
          <select
            className={field}
            required
            name='isbn'
            aria-label='문장을 남길 책'
          >
            <option value=''>책 선택</option>
            {books.map((b) => (
              <option key={b.isbn} value={b.isbn}>
                {b.title}
              </option>
            ))}
          </select>
        )}
        <textarea
          className={field}
          required
          name='text'
          defaultValue={q?.text}
          placeholder='간직할 문장'
          aria-label='문장'
        />
        <input
          className={field}
          name='page'
          defaultValue={q?.page ?? ''}
          inputMode='numeric'
          placeholder='쪽수 (선택)'
          aria-label='쪽수'
        />
        <button className={action} disabled={busy}>
          저장
        </button>
        <button className={action} type='button' onClick={() => setEditor('')}>
          취소
        </button>
      </form>
    );
  }
  function line(item: BookQuote | DailySentence) {
    const d = 'draw_date' in item ? item : null;
    const q = 'id' in item ? item : saved(item);
    const key = d ? 'daily-' + d.draw_date : q!.id;
    const draw = q ? q.source_draw_date : d?.draw_date;
    const info = draw ? notes.get(draw) : q;
    const marks = info?.underline_days ?? [];
    const marked = marks.includes(today);
    const write = (what: string, memo = '') => {
      const form = new FormData();
      if (draw) form.set('draw', draw);
      else if (q) form.set('quote', q.id);
      form.set('action', what);
      form.set('memo', memo);
      submit(form);
    };
    return (
      <div key={key} className='min-w-0 py-4'>
        <button
          id={'line-' + key}
          aria-expanded={active === key}
          onClick={() => select(key)}
          className='block w-full scroll-mt-32 text-left leading-[1.85] break-keep whitespace-pre-wrap [overflow-wrap:anywhere] focus-visible:outline-primary'
        >
          <span
            className={
              marks.length
                ? 'underline decoration-teal-300 decoration-4 underline-offset-4'
                : ''
            }
          >
            {item.text}
          </span>
          <span className='mt-2 flex flex-wrap gap-3 text-xs text-text-subtle'>
            {item.page && <span>{item.page}쪽</span>}
            {!d && q && <span>{dateOf(q).replaceAll('-', '.')} 저장</span>}
            {!d && draw && <span>오늘의 문장에서 담음</span>}
            {marks.length > 0 && <span>밑줄 {marks.length}회</span>}
          </span>
        </button>
        {info?.note_memo && (
          <p className='mt-2 border-l-2 border-teal-300 pl-3 text-sm leading-relaxed whitespace-pre-wrap text-text-body [overflow-wrap:anywhere]'>
            {info.note_memo}
          </p>
        )}
        {active === key && (
          <>
            <div className='mt-2 flex flex-wrap gap-1'>
              {d &&
                (q ? (
                  <button className={action} onClick={() => reveal(q)}>
                    내 문장 보기
                  </button>
                ) : (
                  <button
                    className={action}
                    disabled={busy}
                    onClick={() => write('collect')}
                  >
                    <Plus size={15} />내 문장에 담기
                  </button>
                ))}
              <button
                className={action}
                disabled={busy}
                onClick={() => write(marked ? 'undo' : 'mark')}
              >
                <Underline size={15} />
                {marked ? '오늘 밑줄 취소' : '밑줄 긋기'}
              </button>
              <button
                className={action}
                onClick={() => setEditor(editor === 'memo' ? '' : 'memo')}
              >
                <NotebookPen size={15} />
                메모{info?.note_memo ? ' 수정' : ''}
              </button>
              {!d && (
                <button className={action} onClick={() => setEditor('edit')}>
                  <Pencil size={14} />
                  수정
                </button>
              )}
            </div>
            {editor === 'memo' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  write(
                    'memo',
                    String(new FormData(e.currentTarget).get('memo') ?? '')
                  );
                }}
              >
                <textarea
                  name='memo'
                  maxLength={1000}
                  className={field}
                  aria-label='나만 보는 메모'
                  placeholder='나만 보는 메모'
                  defaultValue={info?.note_memo}
                />
                <button className={action} disabled={busy}>
                  저장
                </button>
                {info?.note_memo && (
                  <button
                    className={action}
                    disabled={busy}
                    type='button'
                    onClick={() => write('memo')}
                  >
                    메모 삭제
                  </button>
                )}
                <button
                  type='button'
                  className={action}
                  onClick={() => setEditor('')}
                >
                  취소
                </button>
              </form>
            )}
            {editor === 'edit' && q && editForm(q)}
          </>
        )}
      </div>
    );
  }
  const days = draws.filter(
    (d) =>
      (!date || date === d.draw_date) &&
      (matches(d.book_title) ||
        matches(d.text) ||
        matches(
          (saved(d) ? meta(saved(d)!) : notes.get(d.draw_date))?.note_memo ?? ''
        ))
  );
  return (
    <section className='space-y-5'>
      {sun && !date && (
        <button
          onClick={() => reveal(sun.q)}
          className='block w-full rounded-2xl bg-amber-50 p-5 text-left text-slate-900'
        >
          <span className='flex items-center gap-1.5 text-sm font-bold text-amber-900'>
            <Sun size={17} />
            오늘의 햇살 {sun.anniversary && ' · 1년 전 오늘'}
          </span>
          <span
            className={
              'mt-3 line-clamp-3 leading-relaxed ' +
              (meta(sun.q)?.underline_days?.length
                ? 'underline decoration-teal-300 decoration-4'
                : '')
            }
          >
            {sun.q.text}
          </span>
          <span className='mt-2 block text-xs'>
            {title(sun.g)} · {dateOf(sun.q)}
          </span>
        </button>
      )}
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex gap-4'>
          {[false, true].map((k) => (
            <button
              className='min-h-10 text-sm font-semibold aria-pressed:text-primary'
              key={String(k)}
              aria-pressed={daily === k}
              onClick={() => {
                setDate(undefined);
                setDaily(k);
                select('');
                setSearch('');
              }}
            >
              {k ? '오늘의 문장 ' + draws.length : '내 문장 ' + lines.length}
            </button>
          ))}
        </div>
        {!daily && books.length > 0 && (
          <button
            className={action}
            onClick={() => {
              setActive('');
              setEditor('add');
            }}
          >
            <Plus size={16} />
            문장 남기기
          </button>
        )}
      </div>
      {date && (
        <div className='flex items-center justify-between text-sm'>
          <strong>{date} 기록</strong>
          <button onClick={() => setDate(undefined)} className={action}>
            전체 날짜 보기
          </button>
        </div>
      )}
      {daily && !date && !draws.some((d) => d.draw_date === today) && todaySlot}
      {editor === 'add' && editForm()}
      {error && <p role='alert'>{error}</p>}
      <div className='flex gap-3'>
        <input
          type='search'
          className={field + ' min-w-0'}
          aria-label='문장, 메모, 책 제목 검색'
          placeholder='문장, 메모, 책 제목 검색'
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setExpanded({});
          }}
        />
        {!daily && (
          <select
            className='rounded-xl border border-line bg-card px-2 text-sm'
            aria-label='문장 정렬'
            value={pageOrder ? 'page' : 'date'}
            onChange={(e) => setPageOrder(e.target.value === 'page')}
          >
            <option value='date'>등록순</option>
            <option value='page'>쪽수순</option>
          </select>
        )}
      </div>
      <div className='divide-y divide-line-soft'>
        {daily
          ? days.map((d) => (
              <article key={d.draw_date} className='flex gap-4 pt-5'>
                <BookCover
                  title={d.book_title}
                  src={d.cover_image}
                  size='xs'
                  decorative
                />
                <div className='min-w-0 flex-1'>
                  <h3 className='font-bold text-text-strong'>{d.book_title}</h3>
                  <p className='mt-1 flex items-center gap-2 text-xs text-text-subtle'>
                    <SentenceDayIcon
                      kind={special.get(d.draw_date)}
                      className='size-4'
                    />
                    {d.draw_date}
                  </p>
                  {line(d)}
                </div>
              </article>
            ))
          : list.map((g) => {
              const open = expanded[g.isbn] ?? (!!term || !!date);
              const origin = sources.get(
                g.quotes.find((q) => q.source_draw_date)?.source_draw_date ?? ''
              );
              return (
                <article key={g.isbn}>
                  <button
                    className='flex w-full items-center gap-4 py-5 text-left'
                    aria-expanded={open}
                    onClick={() =>
                      setExpanded({ ...expanded, [g.isbn]: !open })
                    }
                  >
                    <BookCover
                      title={title(g)}
                      src={g.book?.cover_image ?? origin?.cover_image ?? null}
                      size='xs'
                      decorative
                    />
                    <span className='min-w-0 flex-1'>
                      <b className='block break-keep text-black [overflow-wrap:anywhere] dark:text-white'>
                        {title(g)}
                      </b>
                      <span className='mt-1 inline-block text-xs text-text-subtle'>
                        {g.book?.author ?? origin?.author}
                      </span>
                      <strong className='ml-2 text-sm font-bold text-primary'>
                        문장 {g.quotes.length}개
                      </strong>
                    </span>
                    <ChevronDown
                      className={'size-4 ' + (open ? 'rotate-180' : '')}
                    />
                  </button>
                  {open && (
                    <div className='divide-y divide-line-soft pb-4 md:ml-16'>
                      {g.book && (
                        <div className='flex justify-between'>
                          <Link
                            href={'/' + username + '/' + g.book.id}
                            className={action}
                          >
                            책 상세
                          </Link>
                          <button
                            className={action}
                            onClick={() => {
                              setEditor('add' + g.isbn);
                              setActive('');
                            }}
                          >
                            <Plus size={15} />
                            문장 추가
                          </button>
                        </div>
                      )}
                      {editor === 'add' + g.isbn && editForm(undefined, g)}
                      {g.quotes.map(line)}
                    </div>
                  )}
                </article>
              );
            })}
      </div>
      {!(daily ? days : list).length && (
        <p className='py-8 text-center text-sm text-text-subtle'>
          {term ? '검색 결과가 없어요.' : '아직 모은 문장이 없어요.'}
        </p>
      )}
    </section>
  );
};
