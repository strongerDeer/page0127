'use client';

import { useEffect, useRef, useState } from 'react';

import dynamic from 'next/dynamic';
import Link from 'next/link';

import { BookCover, Button, Input } from '@repo/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Search } from 'lucide-react';

import { getBookDetail, searchBooks } from '@/shared/api/book';
import { apiClient } from '@/shared/api/client';
import { getApiErrorMessage } from '@/shared/api/getApiErrorMessage';
import { API_ENDPOINTS } from '@/shared/config/endpoints';
import { useDebounce } from '@/shared/lib/hooks/useDebounce';
import { isValidIsbn13 } from '@/shared/lib/isbn';

import { BookSourceCredit } from '@/entities/book/ui/BookSourceCredit';
import { mapRequestKey } from '@/entities/story/model/mapRequest';
import { mapThumb } from '@/entities/story/model/mapThumb';
import { storyMapPath } from '@/entities/story/model/paths';
import { useCurrentUserContext } from '@/entities/user';

import { parseIsbn } from '@/features/book/lib/parseIsbn';

import { SITE_INFO } from '@/widgets/landing/model/siteInfo';

import type { StorySummary } from '@/entities/story';
import type { ProviderBook } from '@/shared/api/book-provider';

const PushPromptCard = dynamic(() =>
  import('@/features/push').then((mod) => mod.PushPromptCard)
);

const PAGE_SIZE = 5;
const findBooks = async (query: string, page: number) => {
  const isbn = parseIsbn(query);
  if (isbn) {
    const book = await getBookDetail(isbn);
    if (book && book.source !== 'manual')
      return { items: [book], totalResults: 1 };
  }
  return searchBooks(query, { page, maxResults: PAGE_SIZE });
};

const BookSummary = ({ book }: { book: ProviderBook }) => (
  <div className='flex min-w-0 flex-1 items-center gap-3'>
    <BookCover
      src={book.coverImage || null}
      title={book.title}
      size='xs'
      small
      decorative
    />
    <div className='min-w-0 text-left'>
      <p className='line-clamp-2 text-sm font-semibold wrap-anywhere text-text-strong'>
        {book.title}
      </p>
      <p className='mt-1 line-clamp-2 text-xs text-text-subtle'>
        {[book.author, book.publisher, book.pubDate?.slice(0, 4)]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <BookSourceCredit
        source={book.source}
        providerItemId={book.providerItemId}
        isbn={book.isbn}
        className='mt-1 text-xs text-text-subtle'
      />
    </div>
  </div>
);

export const MapRequest = ({
  stories,
  returnIsbn,
  onClearRequest,
  onShowRequests,
}: {
  onShowRequests: () => void;
  stories: StorySummary[];
  returnIsbn: string | null;
  onClearRequest: () => void;
}) => {
  const queryClient = useQueryClient();
  const { currentUser, isLoading } = useCurrentUserContext();
  const section = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<ProviderBook | null>(null);
  // 로그인 복귀 경로는 검색어가 아니라 이미 고른 판본이다. 주소만으로 신청하지 않는다.
  const isbn = isValidIsbn13(returnIsbn) ? returnIsbn?.trim() : undefined;
  const published =
    isbn && stories.find((story) => story.bookIsbn === isbn && mapThumb(story));
  const restoring = !!isbn && !published;
  const restored = useQuery({
    queryKey: ['map-request-return', isbn],
    queryFn: async () => {
      if (!isbn) return null;
      const result = await findBooks(isbn, 1);
      return (
        result.items.find(
          (book) => book.isbn === isbn && book.source !== 'manual'
        ) ?? null
      );
    },
    enabled: restoring,
    retry: false,
    staleTime: Infinity,
  });
  const selected = restoring ? restored.data : picked;
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const term = useDebounce(query.trim(), 400);
  const searching = term !== query.trim();
  const results = useQuery({
    queryKey: ['map-request-books', term, page],
    queryFn: () => findBooks(term, page),
    enabled: !!term && !searching && !selected,
    retry: false,
    staleTime: 60000,
  });
  const books = results.data?.items ?? [];
  const pages = Math.ceil((results.data?.totalResults ?? 0) / PAGE_SIZE);

  const loadingSelection = restoring && restored.isPending;
  useEffect(() => {
    if (
      !isLoading &&
      !loadingSelection &&
      window.location.hash === '#map-request'
    )
      section.current?.scrollIntoView();
  }, [isLoading, loadingSelection]);

  const clearSelection = () => {
    setPicked(null);
    setError('');
    onClearRequest();
  };

  const submit = async (book: ProviderBook) => {
    if (pending || !currentUser) return;
    setPending(true);
    setError('');
    try {
      const { data } = await apiClient.post<{ duplicate: boolean }>(
        API_ENDPOINTS.stories.mapRequests,
        { isbn: book.isbn }
      );
      void queryClient.invalidateQueries({
        queryKey: mapRequestKey(currentUser.id),
      });
      clearSelection();
      setQuery('');
      setPage(1);
      setMessage(
        data.duplicate
          ? '이미 신청하신 책이에요.'
          : '신청을 받았어요. 인물관계도가 공개되면 알림함에 소식을 전해 드릴게요.'
      );
    } catch (err) {
      setError(getApiErrorMessage(err, '신청을 보내지 못했어요.'));
    } finally {
      setPending(false);
    }
  };

  return (
    <section
      ref={section}
      id='map-request'
      className='scroll-mt-24 rounded-2xl border border-line-soft bg-sunken p-4 sm:p-5'
    >
      <h2 className='font-semibold break-keep text-text-strong'>
        다음엔 어떤 책의 인물관계도를 그릴까요?
      </h2>
      {message && currentUser && (
        <div className='mt-3'>
          <p role='status' className='text-sm font-medium text-primary'>
            {message}
          </p>
          <button
            type='button'
            onClick={onShowRequests}
            className='mt-1 min-h-9 text-sm font-semibold text-primary hover:underline'
          >
            내 신청 목록 보기
          </button>
          <PushPromptCard context='map-request' className='mt-3 bg-card px-4' />
        </div>
      )}
      {published ? (
        <Link
          href={storyMapPath(published.slug)}
          className='mt-3 block text-sm font-semibold text-primary'
        >
          {published.bookTitle || published.title} 인물관계도 보기
        </Link>
      ) : restoring && !selected ? (
        restored.isPending ? (
          <p role='status' className='mt-3 text-sm text-text-subtle'>
            선택한 책을 불러오고 있어요…
          </p>
        ) : (
          <div className='mt-3 text-sm'>
            <p role='alert'>선택한 책을 불러오지 못했어요.</p>
            <button
              type='button'
              className='min-h-9 font-semibold text-primary'
              onClick={() => void restored.refetch()}
            >
              다시 시도
            </button>
          </div>
        )
      ) : !selected ? (
        <>
          <div className='relative mt-3'>
            <Search
              aria-hidden
              className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-subtle'
            />
            <Input
              type='search'
              aria-label='신청할 책 검색'
              placeholder='책 제목, 저자, ISBN으로 검색'
              className='h-11 rounded-lg bg-card pl-9'
              value={query}
              maxLength={120}
              onChange={(event) => {
                setMessage('');
                setQuery(event.target.value);
                setPage(1);
              }}
            />
          </div>
          {!!query.trim() &&
            (searching || results.isPending ? (
              <p role='status' className='mt-3 text-sm text-text-subtle'>
                책을 찾고 있어요…
              </p>
            ) : results.isError ? (
              <button
                type='button'
                onClick={() => void results.refetch()}
                className='mt-3 text-sm text-primary'
              >
                검색하지 못했어요. 다시 시도하기
              </button>
            ) : (
              <>
                {books.length === 0 && (
                  <p role='status' className='mt-3 text-sm text-text-subtle'>
                    검색 결과가 없어요. 다른 제목이나 저자로 찾아보세요.
                  </p>
                )}
                <ul className='mt-3 divide-y divide-line-soft rounded-xl bg-card px-3'>
                  {books.map((book) => {
                    const existing = stories.find(
                      (story) => story.bookIsbn === book.isbn && mapThumb(story)
                    );
                    return (
                      <li
                        key={book.isbn}
                        className='flex items-center gap-2 py-3'
                      >
                        <BookSummary book={book} />
                        {existing ? (
                          <Link
                            href={storyMapPath(existing.slug)}
                            className='shrink-0 py-2 text-sm font-medium text-primary'
                            aria-label={`${book.title} 인물관계도 보기`}
                          >
                            바로 보기
                          </Link>
                        ) : (
                          <Button
                            variant='outline'
                            type='button'
                            size='sm'
                            className='shrink-0'
                            aria-label={`${book.title} 선택`}
                            onClick={() => setPicked(book)}
                          >
                            선택
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {pages > 1 && (
                  <div className='mt-3 flex items-center justify-center gap-3 text-sm'>
                    <Button
                      variant='ghost'
                      disabled={page <= 1}
                      onClick={() => setPage(page - 1)}
                    >
                      이전
                    </Button>
                    <span>
                      {page} / {pages}
                    </span>
                    <Button
                      variant='ghost'
                      disabled={page >= pages}
                      onClick={() => setPage(page + 1)}
                    >
                      다음
                    </Button>
                  </div>
                )}
              </>
            ))}
        </>
      ) : (
        <div className='mt-3'>
          <div className='rounded-xl bg-card p-3'>
            <BookSummary book={selected} />
          </div>
          {error && (
            <p role='alert' className='mt-3 text-sm text-destructive'>
              {error}
            </p>
          )}
          {!isLoading &&
            (currentUser ? (
              <Button
                type='button'
                className='mt-3 h-11 w-full'
                disabled={pending}
                onClick={() => void submit(selected)}
              >
                {pending ? '신청 중…' : '인물관계도 신청하기'}
              </Button>
            ) : (
              <Button asChild className='mt-3 h-11 w-full'>
                <Link
                  href={`/login?redirect=${encodeURIComponent(`/blog?view=maps&request=${selected.isbn}#map-request`)}`}
                >
                  로그인하고 신청하기
                </Link>
              </Button>
            ))}
        </div>
      )}
      {(isbn || selected) && (
        <button
          type='button'
          className='mt-2 mr-4 min-h-9 text-sm text-text-subtle underline'
          disabled={pending}
          onClick={clearSelection}
        >
          다른 책 고르기
        </button>
      )}
      {!currentUser && !isLoading && (
        <a
          href={SITE_INFO.contact.kakaoOpenChatUrl}
          target='_blank'
          rel='noopener noreferrer'
          className='mt-2 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-text-body hover:underline'
        >
          카카오톡으로 신청하기 <ArrowUpRight aria-hidden className='size-4' />
        </a>
      )}
    </section>
  );
};
