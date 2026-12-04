'use client';

import { useState, useTransition } from 'react';

import Link from 'next/link';

import { BookCover, Button, Input } from '@repo/ui';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';

import { searchBooks } from '@/shared/api/book';

import { addCatalogBookAction } from '../api/catalogActions';

import type { ProviderBook } from '@/shared/api/book-provider';

type Added = { id: string; title: string; existed: boolean };

/**
 * 전체 도서에 책 넣기 — 도서 추가 화면과 같은 서점 검색(/api/books/search, YES24)으로 찾고
 * "넣기"를 누르면 서버가 서점 원본 정보를 다시 확인해 넣는다(addCatalogBookAction).
 * 서재에는 담지 않는다 — 책 정보 페이지와 에디터 노트를 먼저 준비해 두는 용도.
 */
export const CatalogAddPanel = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProviderBook[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [addingIsbn, setAddingIsbn] = useState<string | null>(null);
  const [added, setAdded] = useState<Added | null>(null);
  const [, startTransition] = useTransition();

  const search = async () => {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    try {
      const { items } = await searchBooks(q, { maxResults: 8 });
      setResults(items);
    } catch {
      toast.error('검색하지 못했어요. 잠시 뒤 다시 해 주세요.');
      setResults(null);
    } finally {
      setSearching(false);
    }
  };

  const add = (book: ProviderBook) => {
    setAddingIsbn(book.isbn);
    startTransition(async () => {
      const result = await addCatalogBookAction(book.isbn);
      setAddingIsbn(null);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setAdded(result);
      toast.success(
        result.existed
          ? `『${result.title}』은 이미 전체 도서에 있어요.`
          : `『${result.title}』을 전체 도서에 넣었어요.`
      );
    });
  };

  return (
    <section className='space-y-3 rounded-xl border border-line p-4'>
      <h2 className='font-medium'>책 넣기</h2>
      <form
        className='flex gap-2'
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <Input
          type='search'
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder='서점에서 제목·저자·ISBN 으로 찾기'
          aria-label='서점에서 책 찾기'
        />
        <Button type='submit' variant='outline' disabled={searching}>
          <Search className='size-4' aria-hidden />
          {searching ? '찾는 중…' : '찾기'}
        </Button>
      </form>

      {added && (
        <p role='status' className='text-sm text-text-body'>
          {added.existed ? '이미 있는 책: ' : '넣은 책: '}
          <Link
            href={`/books/info/${added.id}`}
            target='_blank'
            className='font-medium text-primary underline'
          >
            『{added.title}』 책 정보 보기
          </Link>
          {' · 아래 목록에서 에디터 노트를 쓸 수 있어요'}
        </p>
      )}

      {results?.length === 0 && (
        <p className='text-sm text-text-subtle'>서점에서 찾지 못했어요.</p>
      )}
      {results && results.length > 0 && (
        <ul className='flex max-h-96 flex-col gap-1 overflow-y-auto'>
          {results.map((book) => (
            <li
              key={`${book.isbn}-${book.providerItemId ?? ''}`}
              className='flex items-center gap-3 rounded-md p-2 hover:bg-accent'
            >
              <BookCover
                src={book.coverImage || null}
                title={book.title}
                size='xs'
                small
                decorative
              />
              <span className='min-w-0 flex-1'>
                <span className='block truncate text-sm font-medium'>
                  {book.title}
                </span>
                <span className='block truncate text-xs text-text-subtle'>
                  {book.author} · {book.publisher} · {book.isbn}
                </span>
              </span>
              <Button
                type='button'
                size='sm'
                variant='outline'
                disabled={addingIsbn !== null}
                onClick={() => add(book)}
              >
                <Plus className='size-4' aria-hidden />
                {addingIsbn === book.isbn ? '넣는 중…' : '넣기'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
