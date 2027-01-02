'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { Button } from '@repo/ui';
import { Card, CardContent, CardHeader, Skeleton } from '@repo/ui';
import { ErrorBoundary, PageContainer } from '@repo/ui';
import { toast } from 'sonner';

import { getBookDetail } from '@/shared/api/book';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { markLibraryChanged } from '@/shared/lib/libraryRevision';

import { bookApi, fillMissingSpine } from '@/entities/book';
import { isNewlyCompleted } from '@/entities/book/model/completion';
import { parseQuoteInput } from '@/entities/quote';

import { notifyNewBadges } from '@/features/badge';
import { useBookCRUD } from '@/features/book/api/useBookCRUD';
import { useBookSearch } from '@/features/book/api/useBookSearch';
import { FIRST_BOOK_CELEBRATION } from '@/features/book/lib/savedBookMessage';
import {
  type BookFormData,
  BookRegistrationForm,
} from '@/features/book/ui/BookRegistrationForm';
import { BookSearchInput } from '@/features/book/ui/BookSearchInput';
import { BookSearchPagination } from '@/features/book/ui/BookSearchPagination';
import { BookSearchResultCard } from '@/features/book/ui/BookSearchResultCard';
import {
  addQuotesAction,
  type QuoteDraftInput,
  QuoteDraftsField,
} from '@/features/book-quote';

import type { Book, BookInput, ProviderBook } from '@/entities/book';

type BookEditPageClientProps = { bookId: string } & (
  | { username: string; dialog?: never }
  | {
      username?: never;
      dialog: {
        isbn: string;
        viewerId: string;
        onSaved: (book: Book) => void;
        onClose: () => void;
        onSavingChange: (saving: boolean) => void;
      };
    }
);

/**
 * 도서 수정 페이지
 *
 * 학습 포인트:
 * - BookRegistrationForm 재사용
 * - 기존 데이터 불러오기
 * - PATCH API 호출
 * - 수정 후 상세 페이지로 리다이렉트
 */
export const BookEditPageClient = ({
  bookId: id,
  username,
  dialog,
}: BookEditPageClientProps) => {
  const router = useRouter();
  const { getBookById, updateBook, isLoading, wasDemoBlocked } = useBookCRUD();
  const [book, setBook] = useState<Book | null>(null);
  const [isUpdating, setUpdating] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const setIsUpdating = (value: boolean) => {
    setUpdating(value);
    dialog?.onSavingChange(value);
  };
  const [quoteDrafts, setQuoteDrafts] = useState<QuoteDraftInput[]>([]);

  // "책 선택부터 다시" — 검색으로 다른 책을 골라 현재 기록에 덮어씌운다.
  // reselectedBook이 있으면 폼 미리보기·저장 시 원래 book 대신 이 책 정보를 쓴다.
  const [isReselecting, setIsReselecting] = useState(false);
  const [reselectedBook, setReselectedBook] = useState<ProviderBook | null>(
    null
  );
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [searchDraft, setSearchDraft] = useState('');
  const {
    books: searchResults,
    isLoading: isSearching,
    error: searchError,
    search,
    goToPage,
    checkMore,
    currentPage,
    hasNext,
    needsCheck,
    resultQuery,
  } = useBookSearch({ includeCatalog: false, searchLocation: 'book_edit' });
  const searchPending =
    isSearching || (!!searchDraft.trim() && searchDraft.trim() !== resultQuery);

  const searchInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isReselecting) searchInputRef.current?.focus();
  }, [isReselecting]);

  // 책 데이터 불러오기
  useEffect(() => {
    // AbortController: 컴포넌트 언마운트 시 진행 중인 fetch를 취소
    const controller = new AbortController();

    const loadBook = async () => {
      const data = await getBookById(id);
      // abort된 경우 setBook 호출하지 않음 (언마운트된 컴포넌트에 상태 변경 방지)
      if (!controller.signal.aborted) {
        setLoadFailed(!data);
        setBook(data);
      }
    };

    loadBook();

    return () => controller.abort();
  }, [id, getBookById]);

  const handleSubmit = async (formData: BookFormData) => {
    if (isUpdating) return;
    const quotesToSave = quoteDrafts.filter((draft) => draft.text.trim());
    for (const { text, page } of quotesToSave) {
      const parsed = parseQuoteInput(text, page);
      if (!parsed.ok) {
        toast.error(parsed.message);
        return;
      }
    }
    setIsUpdating(true);

    // 저장 **전에** 판정해야 한다 — updateBook 이 성공하면 book 은 이미 새 상태다.
    // 판정 규칙은 서버가 활동 기록을 만들 때 쓰는 것과 같은 함수를 쓴다.
    const justCompleted = isNewlyCompleted(book?.status, formData.status);
    // 한 줄 독후감이 새로 생기거나 바뀌었는지 — 글은 보내지 않는다
    const nextReview = formData.one_line_review?.trim() ?? '';
    const reviewChanged =
      nextReview !== '' && nextReview !== (book?.one_line_review ?? '').trim();
    const reviewIsNew = !(book?.one_line_review ?? '').trim();

    // 책을 다시 선택했다면 도서 자체 정보(제목/저자/표지 등)도 함께 갱신
    const updates: Partial<BookInput> = { ...formData };
    if (reselectedBook) {
      updates.isbn = reselectedBook.isbn;
      updates.title = reselectedBook.title;
      updates.sub_title = reselectedBook.subTitle;
      updates.source = reselectedBook.source;
      updates.provider_item_id = reselectedBook.providerItemId;
      updates.author = reselectedBook.author;
      updates.publisher = reselectedBook.publisher;
      // 표지는 어댑터가 이미 최대 해상도로 맞춰 준다
      updates.cover_image = reselectedBook.coverImage;
      // 책등(spine) 이미지는 실제로 존재하는지 확인해야 하는데, 이 검증(최대 3초)을
      // 저장 전에 기다리면 체감 저장 시간이 늘어난다. 저장을 먼저 끝내고
      // 검증은 아래에서 저장 성공 후 백그라운드로 돌린다.
      updates.spine_image = null;
      updates.description = reselectedBook.description;
      updates.pub_date = reselectedBook.pubDate ?? undefined;
      updates.category = reselectedBook.category;
      updates.page_count = reselectedBook.page ?? undefined;
    }

    const result = await updateBook(id, updates);

    if (result) {
      // PATCH 응답에는 별도 테이블의 개인 메모가 빠져 있다.
      const saved = {
        ...result,
        personal_memo: formData.personal_memo ?? null,
      };
      dialog?.onSaved(saved);
      if (reviewChanged) {
        trackEvent('review_save', { edit: !reviewIsNew, from: 'edit' });
      }
      if (justCompleted) {
        trackEvent('book_complete', { from: 'edit' });
        void bookApi.getBookStats().then(
          ({ totalCompletedBooks }) => {
            toast.success(
              totalCompletedBooks === 1
                ? FIRST_BOOK_CELEBRATION
                : '완독 기록을 저장했어요.'
            );
          },
          () => toast.success('완독 기록을 저장했어요.')
        );
        // 이 완독으로 새 뱃지를 받았으면 축하 토스트 — 이동을 막지 않도록 기다리지 않는다
        void notifyNewBadges(id, router.push);
      }

      // 책등 이미지 확인 — 저장을 막지 않도록 결과를 기다리지 않는다. 서버에서 먼저 확인한다
      if (reselectedBook) {
        void fillMissingSpine({
          id,
          spine_image: null,
          source: reselectedBook.source,
          provider_item_id: reselectedBook.providerItemId,
        });
      }

      if (quotesToSave.length > 0) {
        const quoteResult = await addQuotesAction(
          result.isbn,
          quotesToSave
        ).catch(() => ({
          ok: false as const,
          message: '문장을 저장하지 못했어요.',
        }));
        if (!quoteResult.ok) {
          // 기록은 이미 저장됐다. 화면에 입력을 남겨 문장 저장을 다시 시도할 수 있게 한다.
          setBook(saved);
          setReselectedBook(null);
          toast.error(`책 기록은 저장했어요. ${quoteResult.message}`);
          setIsUpdating(false);
          return;
        }
        setQuoteDrafts([]);
        markLibraryChanged();
        trackEvent('quote_save', { edit: false, from: 'edit' });
      }

      if (!justCompleted) toast.success('책 정보를 수정했어요!');
      if (dialog) dialog.onClose();
      else router.push(`/${username}/${id}`);
    } else if (!wasDemoBlocked()) {
      toast.error('책 수정에 실패했어요.');
    }

    setIsUpdating(false);
  };

  const handleCancel = () => {
    if (dialog) dialog.onClose();
    else router.back();
  };

  // 검색 결과에서 책을 고르면 쪽수 등 상세 정보를 보강해 미리보기로 전환
  const handleSelectBook = async (selected: ProviderBook) => {
    trackEvent('book_search_select', { location: 'book_edit' });
    setIsLoadingDetail(true);
    try {
      const detailed = await getBookDetail(selected.isbn);
      // 상세가 없으면(204) 검색 결과 그대로 간다 — 오류가 아니다
      setReselectedBook(detailed ?? selected);
    } catch (error) {
      console.error('상세 정보 조회 실패:', error);
      setReselectedBook(selected);
      toast.error('상세 정보 조회에 실패했어요. 기본 정보로 진행할게요.');
    } finally {
      setIsLoadingDetail(false);
      setIsReselecting(false);
    }
  };

  if (
    loadFailed ||
    (dialog &&
      book &&
      (book.isbn !== dialog.isbn || book.user_id !== dialog.viewerId))
  ) {
    return (
      <div className='space-y-4'>
        <p role='alert'>
          독서 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.
        </p>
        <Button variant='outline' onClick={handleCancel}>
          {dialog ? '닫기' : '돌아가기'}
        </Button>
      </div>
    );
  }

  // 로딩 중
  if (!book || (isLoading && !isUpdating)) {
    if (dialog) return <p role='status'>기록을 불러오는 중…</p>;
    return (
      <ErrorBoundary>
        <PageContainer>
          <Card>
            <CardHeader>
              <Skeleton className='h-8 w-32' />
            </CardHeader>
            <CardContent className='space-y-6'>
              {/* 책 정보 미리보기 */}
              <div className='flex gap-4 rounded-lg bg-muted/50 p-4'>
                <Skeleton className='h-32 w-24 shrink-0' />
                <div className='flex-1 space-y-2'>
                  <Skeleton className='h-6 w-3/4' />
                  <Skeleton className='h-4 w-1/2' />
                  <Skeleton className='h-4 w-1/3' />
                </div>
              </div>

              {/* 폼 필드들 */}
              <div className='space-y-4'>
                <Skeleton className='h-10 w-full' />
                <Skeleton className='h-10 w-full' />
                <Skeleton className='h-10 w-full' />
                <Skeleton className='h-20 w-full' />
                <Skeleton className='h-10 w-full' />
              </div>

              {/* 버튼 */}
              <div className='flex gap-3'>
                <Skeleton className='h-10 flex-1' />
                <Skeleton className='h-10 flex-1' />
              </div>
            </CardContent>
          </Card>
        </PageContainer>
      </ErrorBoundary>
    );
  }

  // 저장된 Book 을 공급자 형식으로 되돌린다 (책을 다시 선택했다면 그 책 정보 우선).
  // 수정 화면은 등록 폼을 재사용하므로 폼이 아는 한 가지 형태로 맞춰 준다.
  const providerBookFormat: ProviderBook = reselectedBook || {
    isbn: book.isbn,
    title: book.title,
    subTitle: book.sub_title,
    author: book.author || '',
    publisher: book.publisher || '',
    pubDate: book.pub_date,
    description: book.description || '',
    category: book.category || '',
    coverImage: book.cover_image || '',
    spineImage: book.spine_image,
    backImage: null,
    page: book.page_count,
    toc: book.toc,
    // 저장된 책에는 치수가 없다 — 백필이 global_books 에만 채운다
    dimensions: null,
    // 저장된 책은 어느 공급자에서 왔는지 행에 남아 있지 않다. 이 값은 폼 표시에만
    // 쓰이고 다시 저장되지 않으므로, 실제 출처를 꾸며내지 않도록 manual 로 둔다.
    source: 'manual',
    providerItemId: null,
    providerLink: '',
  };

  // 책 선택 화면 — "책 선택부터 다시" 클릭 시 폼 대신 검색 UI를 보여준다
  if (isReselecting) {
    return (
      <ErrorBoundary>
        <PageContainer>
          <h1 className='heading-1 mb-6'>책 다시 선택</h1>

          {isLoadingDetail ? (
            <p className='text-center text-muted-foreground'>
              도서 상세 정보를 불러오는 중...
            </p>
          ) : (
            <div className='space-y-6'>
              <BookSearchInput
                ref={searchInputRef}
                onSearch={search}
                onQueryChange={setSearchDraft}
                initialQuery={searchDraft}
                isLoading={searchPending}
              />

              {searchPending && (
                <p role='status' className='text-center text-muted-foreground'>
                  검색 중...
                </p>
              )}

              {!searchPending && searchResults.length > 0 && (
                <div className='space-y-3'>
                  <p className='text-sm text-text-subtle'>
                    서점 검색 결과 {searchResults.length}권
                  </p>
                  <div className='divide-y divide-line-soft border-t border-line'>
                    {searchResults.map((result, index) => (
                      <BookSearchResultCard
                        key={`${result.isbn}-${index}`}
                        book={result}
                        onSelect={handleSelectBook}
                      />
                    ))}
                  </div>
                </div>
              )}

              {!searchPending && searchError && (
                <p
                  role='alert'
                  className='text-center text-sm text-destructive'
                >
                  {searchError}
                </p>
              )}

              {!searchPending && (currentPage > 1 || hasNext || needsCheck) && (
                <BookSearchPagination
                  currentPage={currentPage}
                  hasNext={hasNext}
                  needsCheck={needsCheck}
                  failed={!!searchError}
                  onPageChange={goToPage}
                  onCheckMore={checkMore}
                />
              )}

              {!searchPending &&
                !needsCheck &&
                !searchError &&
                searchResults.length === 0 && (
                  <p className='text-center text-muted-foreground'>
                    {resultQuery
                      ? '찾은 책이 없어요'
                      : '도서 제목을 검색해주세요'}
                  </p>
                )}

              <Button
                type='button'
                variant='outline'
                onClick={() => setIsReselecting(false)}
              >
                취소
              </Button>
            </div>
          )}
        </PageContainer>
      </ErrorBoundary>
    );
  }

  const form = (
    <BookRegistrationForm
      inDialog={!!dialog}
      bookSection={
        dialog ? (
          <p className='line-clamp-2 break-keep text-sm text-text-subtle'>
            {book.title}
          </p>
        ) : undefined
      }
      book={providerBookFormat}
      onSubmit={handleSubmit}
      onCancel={handleCancel}
      onReselectBook={dialog ? undefined : () => setIsReselecting(true)}
      isLoading={isUpdating}
      quotesSection={
        <fieldset disabled={isUpdating} className='min-w-0'>
          <QuoteDraftsField value={quoteDrafts} onChange={setQuoteDrafts} />
        </fieldset>
      }
      initialData={{
        status: book.status,
        completed_date: book.completed_date || undefined,
        completed_year: book.completed_year ?? undefined,
        start_date: book.start_date || undefined,
        rating: book.rating || undefined,
        is_life_book: book.is_life_book,
        one_line_review: book.one_line_review || undefined,
        personal_memo: book.personal_memo || undefined,
        tags: book.tags || undefined,
        is_public: book.requested_public ?? book.is_public,
      }}
    />
  );

  return (
    <ErrorBoundary>
      {dialog ? form : <PageContainer>{form}</PageContainer>}
    </ErrorBoundary>
  );
};
