'use client';

import { type ReactNode, useState, useTransition } from 'react';

import { useRouter, useSearchParams } from 'next/navigation';

import {
  BookCover,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/ui';
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  NotebookPen,
  Pencil,
  Plus,
  Sun,
  Underline,
} from 'lucide-react';

import { toKstDateKey } from '@/shared/lib/date';
import { markLibraryChanged } from '@/shared/lib/libraryRevision';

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
  today: string;
  groups: QuoteShelfGroup[];
  draws: DailySentence[];
  annotations: Annotation[];
  books: { isbn: string; title: string }[];
  initialDaily?: boolean;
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
  today,
  groups,
  draws,
  annotations,
  books,
  initialDaily = false,
  initialDate,
  todaySlot,
}: Props) => {
  const [localDate, setDate] = useState(initialDate);
  const [localDaily, setDaily] = useState(initialDaily);
  // 달력에서 들어온 날짜와 뒤로 가기는 현재 주소를 따른다.
  const query = useSearchParams();
  const inLibrary = query.get('section') === 'notes';
  const requested = query.get('date');
  const date = inLibrary
    ? requested && /^\d{4}-(0[1-9]|1[0-2])(?:-\d{2})?$/.test(requested)
      ? requested
      : undefined
    : localDate;
  const daily = inLibrary ? query.get('tab') === 'daily' : localDaily;
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('date');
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
            (!date || dateOf(q).startsWith(date)) &&
            (matches(title(g)) ||
              matches(g.book?.author ?? '') ||
              (q.page != null && matches(q.page + '쪽')) ||
              matches(q.text) ||
              matches(meta(q)?.note_memo ?? ''))
        )
        .sort((a, b) =>
          sort === 'page'
            ? (a.page ?? Infinity) - (b.page ?? Infinity)
            : (sort === 'latest' ? -1 : 1) *
              (Date.parse(a.created_at) - Date.parse(b.created_at))
        ),
    }))
    .filter((g) => g.quotes.length);
  const ink = (count: number) =>
    count
      ? 'box-decoration-clone underline decoration-[.23em] underline-offset-[.12em] ' +
        (count === 1
          ? 'decoration-[#ffedac]'
          : count === 2
            ? 'decoration-[#ffdab0]'
            : 'decoration-[#ffc6c1]')
      : '';
  function select(key: string) {
    setActive(key === active ? '' : key);
    setEditor('');
    setError('');
  }
  function showAll(nextDaily: boolean) {
    if (!inLibrary) {
      setDate(undefined);
      setDaily(nextDaily);
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('date');
    if (nextDaily) url.searchParams.set('tab', 'daily');
    else url.searchParams.delete('tab');
    window.history.replaceState(null, '', url);
  }
  function reveal(q: BookQuote) {
    showAll(false);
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
          showAll(false);
        }
        setEditor('');
        markLibraryChanged();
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
          <Select required name='isbn'>
            <SelectTrigger
              className='w-full rounded-xl border-line bg-card'
              aria-label='문장을 남길 책'
            >
              <SelectValue placeholder='책 선택' />
            </SelectTrigger>
            <SelectContent aria-label='문장을 남길 책'>
              {books.map((b) => (
                <SelectItem key={b.isbn} value={b.isbn}>
                  {b.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
  function line(item: BookQuote | DailySentence, commonDay?: string) {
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
      <div key={key} className={d ? 'min-w-0 pt-2' : 'min-w-0 py-3.5 md:py-4'}>
        <button
          id={'line-' + key}
          aria-expanded={active === key}
          onClick={() => select(key)}
          className='block w-full scroll-mt-32 text-left text-[15px] leading-[1.75] font-medium text-text-body [overflow-wrap:anywhere] hover:text-primary focus-visible:outline-primary aria-expanded:text-primary md:text-base md:leading-[1.82]'
        >
          {!d && (draw || !commonDay) && (
            <span className='mb-1 block text-xs text-text-subtle'>
              {draw && (
                <span className='mr-2 font-semibold text-primary'>
                  오늘의 문장에서 담음
                </span>
              )}
              {!commonDay && q && dateOf(q).replaceAll('-', '.') + ' 저장'}
            </span>
          )}
          {!d && item.page != null && (
            <span className='mr-2 text-xs font-semibold text-text-subtle md:mr-3 md:text-[13px]'>
              {item.page}쪽
            </span>
          )}
          <span
            className={'whitespace-pre-wrap select-text ' + ink(marks.length)}
          >
            {item.text}
          </span>
          {marks.length > 0 && (
            <span className='ml-2 inline-block text-xs text-text-subtle'>
              밑줄 {marks.length}회
            </span>
          )}
        </button>
        {info?.note_memo && (
          <p className='mt-2 border-l-2 border-[#d8caba] pl-3 text-sm leading-relaxed whitespace-pre-wrap text-text-body [overflow-wrap:anywhere]'>
            <b className='mr-2 text-xs text-[#75624a] dark:text-amber-200'>
              메모
            </b>
            <span>{info.note_memo}</span>
          </p>
        )}
        {active === key && (
          <>
            <div
              className={`mt-3 flex flex-wrap gap-2 [&>button]:bg-muted [&>button]:px-2.5 [&>button]:text-[13px] [&>button]:text-text-body [&>button:hover]:text-primary ${d ? 'max-md:-ml-[58px] max-md:gap-1.5 max-md:[&>button]:grow max-md:[&>button]:px-1.5' : ''}`}
            >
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
                    <Bookmark size={15} aria-hidden />내 문장에 담기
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
                  문장 수정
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
      (!date || d.draw_date.startsWith(date)) &&
      (matches(d.book_title) ||
        matches(d.text) ||
        matches(
          (saved(d) ? meta(saved(d)!) : notes.get(d.draw_date))?.note_memo ?? ''
        ))
  );
  return (
    <section className='space-y-4'>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='text-lg font-bold text-text-strong md:text-xl'>
          문장 노트
        </h2>
        {books.length > 0 && (
          <button
            className='inline-flex min-h-10 items-center gap-1 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground'
            onClick={() => {
              setActive('');
              setEditor('add');
            }}
          >
            <Plus size={16} aria-hidden />
            문장 남기기
          </button>
        )}
      </div>
      {sun && !date && (
        <button
          onClick={() => reveal(sun.q)}
          className='grid w-full grid-cols-[32px_minmax(0,1fr)_16px] items-center gap-x-3 gap-y-[9px] rounded-[15px] bg-[linear-gradient(117deg,#fff0cc,#fff8e8_28%,#fffaf0_78%,#fff3d9)] p-4 text-left text-[#342d25] break-keep [overflow-wrap:anywhere] md:grid-cols-[86px_minmax(0,1fr)_18px] md:gap-x-6 md:rounded-[18px] md:p-6'
        >
          <BookCover
            title={title(sun.g)}
            src={sun.g.book?.cover_image ?? null}
            size='full'
            sizes='(min-width: 768px) 80px, 32px'
            decorative
            className='col-start-1 row-start-3 justify-self-center md:row-start-1 md:w-20'
          />
          <span className='contents md:grid md:min-w-0 md:gap-[9px]'>
            <span className='col-span-2 row-start-1 flex items-center gap-1.5 text-[13px] font-bold text-amber-900 md:col-auto md:row-auto md:text-sm'>
              <Sun size={20} className='text-amber-600' aria-hidden />
              오늘의 햇살
              <span className='ml-0.5 border-l border-[#d9bf8c] pl-2 text-xs font-semibold text-[#805d34] md:text-[13px]'>
                {sun.anniversary
                  ? '1년 전 오늘'
                  : dateOf(sun.q).replaceAll('-', '.') + ' 저장'}
              </span>
            </span>
            <span className='col-span-full row-start-2 line-clamp-3 text-base leading-[1.68] font-semibold tracking-[-.022em] whitespace-pre-wrap md:col-auto md:row-auto md:text-lg md:leading-[1.72]'>
              <span className={ink(meta(sun.q)?.underline_days?.length ?? 0)}>
                {sun.q.text}
              </span>
            </span>
            <span className='col-start-2 col-end-4 row-start-3 line-clamp-2 text-xs font-medium text-[#795e40] md:col-auto md:row-auto md:text-[13px]'>
              {title(sun.g)}
              {sun.q.page != null && ' · ' + sun.q.page + '쪽'}
            </span>
          </span>
          <ChevronRight
            aria-hidden
            className='col-start-3 row-start-1 size-4 text-amber-900 md:size-[18px]'
          />
        </button>
      )}
      <div
        className='flex gap-4 border-b border-line-soft md:gap-6'
        role='group'
        aria-label='문장 종류'
      >
        {[false, true].map((k) => (
          <button
            className='group -mb-px flex min-h-11 items-center gap-1.5 border-b-[3px] border-transparent pb-1.5 text-sm font-semibold text-text-body aria-pressed:border-primary aria-pressed:font-bold aria-pressed:text-primary md:text-[15px]'
            key={String(k)}
            aria-pressed={daily === k}
            onClick={() => {
              showAll(k);
              select('');
              setSearch('');
              setExpanded({});
            }}
          >
            {k ? '오늘의 문장' : '내 문장'}{' '}
            <span className='rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums group-aria-pressed:bg-accent'>
              {k ? draws.length : lines.length}
            </span>
          </button>
        ))}
      </div>
      {date && (
        <div className='flex items-center justify-between text-sm'>
          <strong>
            {date.length === 7
              ? date.slice(0, 4) + '년 ' + Number(date.slice(5)) + '월'
              : date}{' '}
            기록
          </strong>
          <button onClick={() => showAll(daily)} className={action}>
            전체 날짜 보기
          </button>
        </div>
      )}
      {daily && !date && !draws.some((d) => d.draw_date === today) && todaySlot}
      {editor === 'add' && editForm()}
      {error && <p role='alert'>{error}</p>}
      <div className='flex gap-2 md:gap-2.5'>
        <Input
          type='search'
          className='h-10 rounded-xl border-line bg-card text-sm'
          aria-label='문장, 메모, 책 제목 검색'
          placeholder='문장, 메모, 책 제목 검색'
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setExpanded({});
          }}
        />
        {!daily && (
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger
              aria-label='문장 정렬'
              className='h-10 w-[122px] shrink-0 rounded-xl border-line bg-card md:w-[142px]'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent aria-label='문장 정렬'>
              <SelectItem value='date'>등록순</SelectItem>
              <SelectItem value='latest'>최근 등록순</SelectItem>
              <SelectItem value='page'>쪽수순</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>
      {daily && days.length > 0 && (
        <p className='text-xs text-text-subtle md:text-[13px]'>
          문장을 누르면 내 문장에 담거나 밑줄을 그을 수 있어요.
        </p>
      )}
      <div className='mt-1 divide-y divide-line-soft border-b border-line-soft'>
        {daily
          ? days.map((d) => (
              <article
                key={d.draw_date}
                className='grid grid-cols-[44px_minmax(0,1fr)] items-start gap-3.5 py-[18px] md:grid-cols-[54px_minmax(0,1fr)] md:gap-[18px] md:py-[22px]'
              >
                <BookCover
                  title={d.book_title}
                  src={d.cover_image}
                  size='full'
                  sizes='(min-width: 768px) 54px, 44px'
                  className='[--book-cover-ratio:2/3]'
                  decorative
                />
                <div className='min-w-0'>
                  <div className='flex flex-col gap-y-0.5 md:flex-row md:flex-wrap md:items-baseline md:gap-x-3'>
                    <h3 className='text-[15px] font-bold text-black [overflow-wrap:anywhere] md:text-base dark:text-white'>
                      {d.book_title}
                    </h3>
                    <p className='flex flex-wrap items-center gap-1 text-xs text-text-subtle md:text-[13px]'>
                      <SentenceDayIcon
                        kind={special.get(d.draw_date)}
                        className='size-4'
                      />
                      {d.draw_date.replaceAll('-', '.')}
                      {d.page != null && ' · ' + d.page + '쪽'}
                      {saved(d) && (
                        <span className='inline-flex items-center gap-1 text-xs font-semibold text-primary'>
                          <Bookmark size={13} fill='currentColor' aria-hidden />
                          담음
                        </span>
                      )}
                    </p>
                  </div>
                  {line(d)}
                </div>
              </article>
            ))
          : list.map((g) => {
              const open = expanded[g.isbn] ?? (!!term || !!date);
              const firstDay = dateOf(g.quotes[0]);
              const commonDay = g.quotes.every((q) => dateOf(q) === firstDay)
                ? firstDay
                : undefined;
              const origin = sources.get(
                g.quotes.find((q) => q.source_draw_date)?.source_draw_date ?? ''
              );
              return (
                <article key={g.isbn}>
                  <div className='relative flex min-h-[86px] items-center gap-2.5 py-4 md:min-h-[104px] md:gap-4 md:py-5'>
                    <BookCover
                      title={title(g)}
                      src={g.book?.cover_image ?? origin?.cover_image ?? null}
                      size='full'
                      sizes='(min-width: 768px) 44px, 36px'
                      decorative
                      className='h-[54px] w-9 shrink-0 md:h-16 md:w-[44px]'
                    />
                    <button
                      className='min-w-0 flex-1 text-left after:absolute after:inset-0'
                      aria-expanded={open}
                      onClick={() =>
                        setExpanded({ ...expanded, [g.isbn]: !open })
                      }
                    >
                      <b className='block text-[15px] leading-snug font-bold break-keep text-black [overflow-wrap:anywhere] md:text-[17px] dark:text-white'>
                        {title(g)}
                      </b>
                      <span className='mt-1 block text-xs text-text-subtle md:text-[13px]'>
                        {(g.book?.author ?? origin?.author) && (
                          <>{g.book?.author ?? origin?.author} · </>
                        )}
                        <strong className='font-extrabold whitespace-nowrap text-primary md:text-sm'>
                          문장 {g.quotes.length}개
                        </strong>
                        {commonDay && (
                          <span className='mt-1 block text-xs md:mt-0 md:ml-3 md:inline-block md:border-l md:border-line md:pl-3'>
                            {commonDay.replaceAll('-', '.')} 저장
                          </span>
                        )}
                      </span>
                    </button>
                    {open && g.book && (
                      <button
                        className='relative inline-flex min-h-10 shrink-0 items-center gap-1 text-xs font-bold text-primary md:text-sm'
                        onClick={() => {
                          setEditor('add' + g.isbn);
                          setActive('');
                        }}
                      >
                        <Plus size={15} aria-hidden />
                        문장 추가
                      </button>
                    )}
                    <ChevronDown
                      aria-hidden
                      className={
                        'pointer-events-none size-5 shrink-0 text-text-body ' +
                        (open ? 'rotate-180' : '')
                      }
                    />
                  </div>
                  {open && (
                    <div className='divide-y divide-line-soft border-t border-line-soft pb-3'>
                      {editor === 'add' + g.isbn && editForm(undefined, g)}
                      {g.quotes.map((q) => line(q, commonDay))}
                    </div>
                  )}
                </article>
              );
            })}
      </div>
      {!(daily ? days : list).length && (
        <p className='py-8 text-center text-sm text-text-subtle'>
          {term
            ? '검색 결과가 없어요.'
            : date
              ? '이 기간에 기록한 문장이 없어요.'
              : daily
                ? '아직 펼친 문장이 없어요.'
                : '아직 모은 문장이 없어요.'}
        </p>
      )}
    </section>
  );
};
