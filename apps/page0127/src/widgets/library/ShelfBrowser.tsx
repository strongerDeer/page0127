import { type ReactNode, useState } from 'react';

import Link from 'next/link';

import * as Dialog from '@radix-ui/react-dialog';
import { BookCover } from '@repo/ui';
import {
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  LibraryBig,
  List,
  NotebookPen,
  Search,
  X,
} from 'lucide-react';

import {
  type Book,
  compareCompleted,
  readingDayCount,
  toCoverSource,
} from '@/entities/book';
import { matchesLibraryBook } from '@/entities/book/model/bookSearch';

import { sortLibraryByCatalog } from '@/features/stats/model/catalogSort';
import {
  bookendCategory,
  orderByCategory,
} from '@/features/stats/model/orderByCategory';
import { BookFeedGrid } from '@/features/stats/ui/BookFeedGrid';

import { PublicBookShelf } from '@/widgets/book/ui/PublicBookShelf';

import type { ReadingMapLinks } from './readingMaps';

type Options = Record<string, string>;
export const Picker = ({
  name,
  value,
  options,
  change,
}: {
  name: string;
  value: string;
  options: Options;
  change: (v: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  const items = Object.entries(options);
  if ('all' in options)
    items.sort(([a], [b]) =>
      a === 'all' ? -1 : b === 'all' ? 1 : Number(b) - Number(a)
    );
  return (
    <>
      <label className='relative hidden items-center md:inline-flex'>
        <select
          aria-label={name}
          value={value}
          onChange={(e) => change(e.target.value)}
          className='h-10 cursor-pointer appearance-none rounded-lg bg-transparent pr-6 pl-2 text-sm font-semibold text-text-body hover:bg-muted focus-visible:outline-primary'
        >
          {items.map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden
          className='pointer-events-none absolute right-1 size-4'
        />
      </label>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger
          aria-label={name + ' ' + options[value]}
          className='flex min-h-10 items-center gap-1 rounded-lg text-xs font-semibold text-text-body sm:text-sm md:hidden'
        >
          {options[value]}
          <ChevronDown aria-hidden size={14} />
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className='fixed inset-0 z-50 bg-slate-900/40' />
          <Dialog.Content
            aria-describedby={undefined}
            className='fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[78dvh] max-w-lg overflow-auto rounded-t-3xl bg-card px-5 pb-[max(24px,env(safe-area-inset-bottom))]'
          >
            <div className='sticky top-0 flex items-center justify-between bg-card py-3'>
              <Dialog.Title className='font-bold'>{name}</Dialog.Title>
              <Dialog.Close aria-label='닫기' className='p-2'>
                <X size={20} />
              </Dialog.Close>
            </div>
            {items.map(([k, v]) => (
              <button
                className='flex min-h-12 w-full items-center justify-between border-t border-line-soft text-sm aria-pressed:font-semibold aria-pressed:text-primary'
                key={k}
                aria-pressed={k === value}
                onClick={() => {
                  change(k);
                  setOpen(false);
                }}
              >
                {v}
                {k === value && <Check size={18} />}
              </button>
            ))}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
};
const labels = {
  completed: '완독',
  reading: '읽는 중',
  want_to_read: '읽고 싶은 책',
};
export type Shelf = keyof typeof labels;
const modes = {
  spine: ['책등', LibraryBig],
  feed: ['표지', LayoutGrid],
  list: ['목록', List],
} as const;
type Mode = keyof typeof modes;

export function sortShelf(books: Book[], shelf: Shelf, order: string) {
  if (order === 'series')
    return orderByCategory(sortLibraryByCatalog(books, 'series'));
  if (order === 'author' || order === 'publisher')
    return sortLibraryByCatalog(books, order);
  return [...books].sort((a, b) => {
    if (order === 'title')
      return a.title.localeCompare(b.title, 'ko', { numeric: true });
    if (order === 'rating')
      return (
        Number(!!b.is_life_book) - Number(!!a.is_life_book) ||
        (b.rating ?? 0) - (a.rating ?? 0)
      );
    const direction = order === 'old' ? 1 : -1;
    if (shelf === 'completed')
      return compareCompleted(a, b, direction === 1 ? 'asc' : 'desc');
    if (shelf === 'reading' && (!a.start_date || !b.start_date))
      return Number(!!b.start_date) - Number(!!a.start_date);
    return (
      direction *
      (shelf === 'reading' ? a.start_date! : a.created_at).localeCompare(
        shelf === 'reading' ? b.start_date! : b.created_at
      )
    );
  });
}

type Props = {
  collection?: string | null;
  clearCollection?: () => void;
  collections: Record<Shelf, Book[]>;
  shelf: Shelf;
  onShelf: (s: Shelf) => void;
  showWishlist: boolean;
  period: ReactNode;
  isOwner: boolean;
  username?: string;
  bookHref: (b: Book) => string;
  today: string;
  maps?: ReadingMapLinks;
  counts?: Record<string, number>;
  extra?: ReactNode;
  empty?: ReactNode;
};
export const ShelfBrowser = ({
  collection,
  clearCollection,
  collections,
  shelf,
  onShelf,
  period,
  showWishlist,
  isOwner,
  username,
  bookHref,
  today,
  maps,
  counts,
  extra,
  empty,
}: Props) => {
  const [views, setViews] = useState<Record<Shelf, Mode>>({
    completed:
      collection === 'life' || collection === 'books' ? 'list' : 'spine',
    reading: 'list',
    want_to_read: 'feed',
  });
  const [orders, setOrders] = useState<Record<Shelf, string>>({
    completed: 'recent',
    reading: 'recent',
    want_to_read: 'recent',
  });
  const [search, setSearch] = useState<string | null>(null);
  const mode = views[shelf],
    order = orders[shelf];
  const source = collections[shelf];
  const filtered = sortShelf(
    collection === 'life'
      ? source.filter((b) => b.is_life_book && !b.is_masked)
      : source,
    shelf,
    order
  ).filter(
    (b) => !search?.trim() || matchesLibraryBook(b, search.trim().toLowerCase())
  );
  const rankMap = new Map<string, number>();
  if (mode === 'feed')
    sortShelf(source, shelf, 'old').forEach((b, i) => rankMap.set(b.id, i + 1));
  const date =
    shelf === 'reading' ? '시작' : shelf === 'completed' ? '완독' : '등록';
  return (
    <section aria-label='책장' className='space-y-4'>
      <div className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
        <div className='flex gap-1 sm:gap-2'>
          {(Object.keys(labels) as Shelf[])
            .filter((k) => k !== 'want_to_read' || showWishlist)
            .map((k) => (
              <button
                key={k}
                aria-pressed={k === shelf}
                onClick={() => {
                  setSearch(null);
                  onShelf(k);
                }}
                className='inline-flex min-h-10 grow items-center justify-center gap-1 rounded-full bg-muted px-1.5 text-xs font-bold whitespace-nowrap text-text-body aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:grow-0 sm:px-3 sm:text-sm lg:bg-transparent'
              >
                {labels[k]}{' '}
                <span className='text-xs font-medium tabular-nums'>
                  {collections[k].length}
                </span>
              </button>
            ))}
        </div>
        <div className='flex flex-wrap items-center gap-x-2 sm:gap-x-3'>
          {shelf === 'completed' && period}
          <Picker
            name='정렬'
            options={{
              recent: '최근 ' + date + '순',
              old: '오래된 ' + date + '순',
              title: '제목순',
              series: '분야·시리즈순',
              author: '저자순',
              publisher: '출판사순',
              ...(shelf === 'completed' ? { rating: '높은 별점순' } : {}),
            }}
            value={order}
            change={(v) => setOrders({ ...orders, [shelf]: v })}
          />
          <button
            className='ml-auto grid size-8 place-items-center rounded-lg text-text-body hover:bg-muted'
            aria-expanded={search !== null}
            aria-label='책 검색'
            onClick={() => setSearch(search === null ? '' : null)}
          >
            {search === null ? <Search size={17} /> : <X size={17} />}
          </button>
          <div className='flex rounded-xl bg-muted p-0.5 md:bg-transparent'>
            {(Object.keys(modes) as Mode[]).map((k) => {
              const [name, Icon] = modes[k];
              return (
                <button
                  key={k}
                  aria-label={name + ' 보기'}
                  aria-pressed={mode === k}
                  className='grid size-8 place-items-center rounded-lg text-text-subtle aria-pressed:bg-card aria-pressed:text-primary sm:size-10 md:aria-pressed:bg-accent'
                  onClick={() => setViews({ ...views, [shelf]: k })}
                >
                  <Icon size={18} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {search !== null && (
        <input
          type='search'
          aria-label='제목, 저자, 출판사 검색'
          className='h-11 w-full rounded-xl border border-line px-3 text-sm'
          placeholder='제목, 저자, 출판사 검색'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}
      {collection === 'life' && (
        <button
          className='inline-flex items-center gap-2 rounded-full bg-accent px-3 py-2 text-sm font-semibold text-primary'
          aria-label='인생책 필터 해제'
          onClick={clearCollection}
        >
          인생책 {filtered.length}권<X size={14} />
        </button>
      )}
      {extra}
      <div key={[shelf, mode, search, order, source.length].join(':')}>
        {!filtered.length ? (
          empty && !search ? (
            empty
          ) : (
            <p className='py-12 text-center text-sm text-text-subtle'>
              {search
                ? '검색 결과가 없어요.'
                : labels[shelf] + ' 목록이 비어 있어요.'}
            </p>
          )
        ) : mode === 'feed' ? (
          <BookFeedGrid
            books={filtered}
            rankMap={rankMap}
            bookHref={(b) => (b.is_masked ? null : bookHref(b))}
            rankLabel={
              shelf === 'want_to_read'
                ? 'WISH'
                : shelf === 'reading'
                  ? 'READING'
                  : 'BOOK'
            }
            batchSize={20}
          />
        ) : mode === 'spine' ? (
          <PublicBookShelf
            books={filtered}
            compact
            physicalSpines
            naturalSpines
            paginate
            deferOffscreenImages
            isOwner={isOwner}
            username={username}
            bookHref={bookHref}
            groupBy={order === 'series' ? bookendCategory : undefined}
          />
        ) : (
          <Rows
            books={filtered}
            bookHref={bookHref}
            isOwner={isOwner}
            today={today}
            maps={maps}
            counts={counts}
          />
        )}
      </div>
    </section>
  );
};

export const Rows = ({
  books,
  bookHref,
  isOwner,
  today,
  maps,
  counts,
}: Pick<Props, 'isOwner' | 'bookHref' | 'today' | 'maps' | 'counts'> & {
  books: Book[];
}) => {
  const [limit, setLimit] = useState(20);
  return (
    <>
      <ul className='divide-y divide-line-soft'>
        {books.slice(0, limit).map((b) => {
          if (b.is_masked)
            return (
              <li key={b.id} className='py-6 text-sm text-text-subtle'>
                비공개 도서
              </li>
            );
          const href = bookHref(b);
          return (
            <li
              key={b.id}
              className='grid grid-cols-[64px_1fr] items-start gap-x-4 gap-y-3 py-5 md:grid-cols-[84px_1fr] md:gap-x-6'
            >
              <Link
                prefetch={false}
                href={href}
                className='row-span-2'
                aria-label={b.title}
              >
                <span className='relative block aspect-[2/3]'>
                  <BookCover
                    {...toCoverSource(b)}
                    size='fill'
                    title={b.title}
                    decorative
                  />
                </span>
              </Link>
              <Link
                prefetch={false}
                href={href}
                className='min-w-0 text-sm text-text-subtle hover:text-primary'
              >
                <strong className='flex items-start gap-2 text-base leading-snug font-bold break-keep text-text-strong [overflow-wrap:anywhere] md:text-lg'>
                  {b.title}
                  <ChevronRight aria-hidden className='mt-1 size-4 shrink-0' />
                </strong>
                <span className='mt-1 block text-xs break-words md:text-sm'>
                  {[b.author, b.category].filter(Boolean).join(' · ')}
                </span>
                <span className='mt-2 block text-xs md:text-sm'>
                  {b.status === 'reading'
                    ? b.start_date
                      ? b.start_date +
                        ' 시작 · ' +
                        readingDayCount(b.start_date, today) +
                        '일째'
                      : '시작일 미등록'
                    : b.status === 'completed'
                      ? [
                          b.completed_date ?? b.completed_year,
                          b.is_life_book
                            ? '인생책'
                            : b.rating
                              ? '★ ' + b.rating
                              : null,
                          b.one_line_review,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : ''}
                  {b.status === 'reading' &&
                    isOwner &&
                    !!counts?.[b.id] &&
                    ' · 문장 ' + counts[b.id] + '개'}
                </span>
              </Link>
              {b.status === 'reading' && (
                <div className='col-span-2 flex flex-wrap gap-2 text-xs font-semibold sm:col-span-1 sm:text-sm'>
                  {isOwner && (
                    <>
                      <Link
                        className='inline-flex h-10 grow items-center justify-center gap-1 rounded-xl border border-line px-3 sm:grow-0'
                        href={href + '#my-quotes'}
                      >
                        <NotebookPen size={16} />
                        문장 남기기
                      </Link>
                      <Link
                        className='inline-flex h-10 grow items-center justify-center gap-1 rounded-xl bg-accent px-3 text-primary sm:grow-0'
                        href={href + '/edit'}
                      >
                        <BookOpenCheck size={16} />
                        완독 기록
                      </Link>
                    </>
                  )}
                  {maps?.[b.id] && (
                    <Link
                      className='self-center text-primary'
                      href={maps[b.id]}
                    >
                      독서 지도
                    </Link>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {books.length > limit && (
        <button
          className='w-full rounded-xl bg-muted py-3 text-sm font-semibold'
          onClick={() => setLimit(limit + 20)}
        >
          더 보기 · {books.length - limit}권 남음
        </button>
      )}
    </>
  );
};
