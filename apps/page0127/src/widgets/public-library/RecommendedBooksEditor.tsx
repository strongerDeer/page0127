'use client';

import { useState } from 'react';

import {
  BookCover,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
} from '@repo/ui';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';

import {
  editOfficialRecommendation,
  searchRecommendationEditions,
} from './api/recommendationActions';

import type { RecommendedEntry } from './model/recommendedShelf';

type Target = {
  book: RecommendedEntry;
  slot: number;
  label?: string;
};

export const RecommendedBooksEditor = ({
  books,
  revision,
}: {
  books: RecommendedEntry[];
  revision: number;
}) => {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const [pending, setPending] = useState(false);
  const [remove, setRemove] = useState<RecommendedEntry>();
  const [target, setTarget] = useState<Target>();
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [editions, setEditions] = useState<
    Awaited<ReturnType<typeof searchRecommendationEditions>>['editions'] | null
  >(null);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');

  const reset = () => {
    setRemove(undefined);
    setTarget(undefined);
    setAdding(false);
    setError('');
    setEditions(null);
    setSelectedId('');
  };

  const findEditions = async (term: string) => {
    setPending(true);
    setError('');
    setEditions(null);
    setSelectedId('');
    try {
      const result = await searchRecommendationEditions(term);
      setEditions(result.error ? null : result.editions);
      setError(result.error ?? '');
    } catch {
      setError('판본을 찾지 못했어요. 다시 시도해 주세요.');
    } finally {
      setPending(false);
    }
  };

  const selectVolume = (next: Target) => {
    setTarget(next);
    const title = next.label
      ? next.book.title.replace(/\s+\d+(?:\s*·\s*\d+)+$/, '')
      : next.book.title;
    setQuery(title);
    void findEditions(title);
  };

  const save = async (
    id: string,
    choice: Parameters<typeof editOfficialRecommendation>[2]
  ) => {
    setPending(true);
    setError('');
    try {
      const result = await editOfficialRecommendation(id, revision, choice);
      if (result.error) {
        setError(result.error);
        return;
      }
      toast.success(
        choice.kind === 'hide'
          ? '추천 목록에서 뺐어요.'
          : choice.kind === 'add'
            ? '추천 목록에 추가했어요.'
            : '판본을 바꿨어요.'
      );
      reset();
    } catch {
      setError('변경을 저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setPending(false);
    }
  };

  const selected = editions?.find(
    (edition) => (edition.id ?? edition.isbn) === selectedId
  );
  const visible = books.filter(({ title }) =>
    title
      .toLocaleLowerCase('ko')
      .includes(filter.trim().toLocaleLowerCase('ko'))
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (!next) {
          reset();
          setFilter('');
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          type='button'
          variant='outline'
          size='md'
          className='order-1 sm:order-2'
        >
          <Pencil aria-hidden />
          추천 책 편집
        </Button>
      </DialogTrigger>
      <DialogContent className='grid max-h-[85dvh] max-w-lg grid-rows-[auto_minmax(0,1fr)] overflow-hidden'>
        <DialogHeader>
          <DialogTitle>
            {remove
              ? '추천 책 빼기'
              : target
                ? '판본 바꾸기'
                : adding
                  ? '추천 책 추가'
                  : '추천 책 편집'}
          </DialogTitle>
          <DialogDescription>
            {remove
              ? '『' + remove.title + '』을 공개 추천 목록에서 뺄까요?'
              : target
                ? target.book.title + (target.label ? ' · ' + target.label : '')
                : adding
                  ? '완독한 책도 추천에 담을 수 있어요.'
                  : '책 상세에서 ‘읽고 싶어요’를 누르면 이 목록에 담겨요.'}
          </DialogDescription>
        </DialogHeader>

        <div className='min-h-0 space-y-3 overflow-y-auto overscroll-contain'>
          {remove ? (
            <div className='flex flex-wrap justify-end gap-2 pt-2'>
              <Button
                type='button'
                variant='outline'
                disabled={pending}
                onClick={reset}
              >
                취소
              </Button>
              <Button
                type='button'
                variant='destructive'
                disabled={pending}
                onClick={() => void save(remove.id, { kind: 'hide' })}
              >
                {pending ? '빼는 중…' : '목록에서 빼기'}
              </Button>
            </div>
          ) : target || adding ? (
            <>
              <form
                className='flex gap-2'
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!pending) void findEditions(query);
                }}
              >
                <Input
                  type='search'
                  aria-label='책 제목 또는 ISBN'
                  placeholder='책 제목 또는 ISBN'
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  maxLength={120}
                />
                <Button
                  type='submit'
                  variant='outline'
                  disabled={pending || !query.trim()}
                >
                  찾기
                </Button>
              </form>
              {pending && (
                <p role='status' className='text-sm'>
                  처리 중…
                </p>
              )}
              {editions?.length === 0 && (
                <p className='text-sm text-text-body'>
                  공개 도서에서 일치하는 판본을 찾지 못했어요. ISBN으로도
                  찾아보세요.
                </p>
              )}
              {editions && editions.length > 0 && (
                <fieldset className='space-y-1'>
                  <legend className='sr-only'>바꿀 판본 선택</legend>
                  {editions.map((edition) => (
                    <label
                      key={edition.id ?? edition.isbn}
                      className='flex cursor-pointer items-center gap-3 rounded-md p-2 hover:bg-sunken'
                    >
                      <input
                        name='recommendation-edition'
                        type='radio'
                        value={edition.id ?? edition.isbn}
                        checked={selectedId === (edition.id ?? edition.isbn)}
                        onChange={() =>
                          setSelectedId(edition.id ?? edition.isbn)
                        }
                        disabled={pending}
                        className='shrink-0 accent-primary'
                      />
                      <BookCover
                        src={edition.cover_image}
                        title={edition.title}
                        size='xs'
                        small
                        decorative
                      />
                      <span className='min-w-0 text-sm'>
                        <span className='block font-medium'>
                          {edition.title}
                        </span>
                        <span className='block text-xs text-text-body'>
                          {[
                            edition.author,
                            edition.publisher,
                            edition.pub_date,
                            edition.isbn,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}
              <div className='sticky bottom-0 flex justify-end gap-2 bg-background py-1'>
                <Button
                  type='button'
                  variant='outline'
                  disabled={pending}
                  onClick={reset}
                >
                  돌아가기
                </Button>
                <Button
                  type='button'
                  disabled={pending || !selected}
                  onClick={() => {
                    if (!selected) return;
                    const edition = selected.id
                      ? { catalogId: selected.id }
                      : { isbn: selected.isbn };
                    if (target) {
                      void save(target.book.id, {
                        kind: 'replace',
                        slot: target.slot,
                        ...edition,
                      });
                    } else {
                      void save('', { kind: 'add', ...edition });
                    }
                  }}
                >
                  {adding ? '추천에 담기' : '판본 저장'}
                </Button>
              </div>
            </>
          ) : (
            <>
              <Button
                type='button'
                variant='outline'
                onClick={() => {
                  setQuery('');
                  setAdding(true);
                }}
              >
                추천 책 추가
              </Button>
              <Input
                type='search'
                aria-label='추천 목록에서 책 찾기'
                placeholder='추천 목록에서 책 찾기'
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
              {visible.length === 0 && (
                <p className='text-sm text-text-body'>
                  {books.length === 0
                    ? '아직 담은 책이 없어요.'
                    : '일치하는 책이 없어요.'}
                </p>
              )}
              <ul className='divide-y divide-line'>
                {visible.map((book) => (
                  <li key={book.id} className='flex items-start gap-3 py-3'>
                    <BookCover
                      src={book.cover_image}
                      title={book.title}
                      size='xs'
                      small
                      decorative
                    />
                    <div className='min-w-0 flex-1'>
                      <p className='break-keep text-sm font-medium'>
                        {book.title}
                      </p>
                      {book.author && (
                        <p className='mt-0.5 text-xs text-text-body'>
                          {book.author}
                        </p>
                      )}
                      <div className='mt-2 flex flex-wrap gap-2'>
                        {(book.editions.length ? book.editions : [book]).map(
                          ({ label }, slot) => {
                            const action = label
                              ? label + ' 판본 바꾸기'
                              : '판본 바꾸기';
                            return (
                              <Button
                                key={slot}
                                type='button'
                                variant='outline'
                                size='sm'
                                aria-label={book.title + ' ' + action}
                                onClick={() =>
                                  selectVolume({ book, slot, label })
                                }
                              >
                                {action}
                              </Button>
                            );
                          }
                        )}
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          aria-label={book.title + ' 빼기'}
                          onClick={() => setRemove(book)}
                        >
                          빼기
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {error && (
            <p role='alert' className='text-sm text-destructive'>
              {error}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
