'use client';

import {
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { Button, ErrorBoundary, Label, PageContainer, Switch } from '@repo/ui';
import { toast } from 'sonner';

import { getBookDetail } from '@/shared/api/book';
import { isDemoReadOnlyError } from '@/shared/api/demoReadOnly';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { toKstDateKey } from '@/shared/lib/date';
import { useLocalStorage } from '@/shared/lib/hooks/useLocalStorage';
import { markLibraryChanged } from '@/shared/lib/libraryRevision';
import { resolveSpineImageUrl } from '@/shared/lib/spineImage';
import { useSubmitLock } from '@/shared/lib/useSubmitLock';
import { BookLoading } from '@/shared/ui/BookLoading';

import {
  BACKGROUND_SPINE_TIMEOUT_MS,
  bookApi,
  fillMissingSpine,
} from '@/entities/book';
import { isOwnedBook } from '@/entities/book/model/ownedKeys';
import { BookSourceCredit } from '@/entities/book/ui/BookSourceCredit';
import { QUOTE_MAX_LENGTH } from '@/entities/quote';

import { notifyNewBadges } from '@/features/badge';
import { useBookCRUD } from '@/features/book/api/useBookCRUD';
import { useBookSearch } from '@/features/book/api/useBookSearch';
import { afterSave } from '@/features/book/lib/afterSave';
import { getBookstoreSelection } from '@/features/book/lib/bookstoreSelection';
import {
  type BulkOptions,
  seriesOffers,
  toBulkPayload,
  toggleSelected,
} from '@/features/book/lib/bulkAdd';
import { type CarryOver, toCarryOver } from '@/features/book/lib/carryOver';
import { findManualDuplicate } from '@/features/book/lib/manualDuplicate';
import { onNewBookEntryRequest } from '@/features/book/lib/newBookEntry';
import {
  resolveReadCount,
  withRemainingReadingCount,
} from '@/features/book/lib/resolveReadCount';
import { savedBookMessage } from '@/features/book/lib/savedBookMessage';
import { BarcodeScanDialog } from '@/features/book/ui/BarcodeScanDialog';
import {
  type BookFormData,
  BookRegistrationForm,
} from '@/features/book/ui/BookRegistrationForm';
import { BookSavedCard } from '@/features/book/ui/BookSavedCard';
import { BookSearchInput } from '@/features/book/ui/BookSearchInput';
import { BookSearchPagination } from '@/features/book/ui/BookSearchPagination';
import { BookSearchResultCard } from '@/features/book/ui/BookSearchResultCard';
import { BulkAddDialog } from '@/features/book/ui/BulkAddDialog';
import { DuplicateBookDialog } from '@/features/book/ui/DuplicateBookDialog';
import { bookImportApi } from '@/features/book-import/api/bookImportApi';
import { MAX_IMPORT_ROWS } from '@/features/book-import/model/limits';
import {
  addQuotesAction,
  hasInvalidQuoteDraft,
  QuoteDraftsField,
} from '@/features/book-quote';
import { uploadManualCover } from '@/features/book-review/lib/uploadManualCover';
import { validateManualBook } from '@/features/book-review/model/review';
import {
  EMPTY_MANUAL_BOOK,
  type ManualBookDraft,
  ManualBookFields,
} from '@/features/book-review/ui/ManualBookForm';
import { SelectionBar } from '@/features/bulk-management/ui/SelectionBar';
import { SignupTracker } from '@/features/onboarding/ui/SignupTracker';

import type { Book, ProviderBook } from '@/entities/book';
import type { QuoteDraftInput } from '@/features/book-quote';

// 직접 등록 폼은 미리보기를 그리지 않으므로 책 자리는 빈 값으로 채운다
const EMPTY_PROVIDER_BOOK: ProviderBook = {
  isbn: '',
  title: '',
  author: '',
  publisher: '',
  subTitle: null,
  source: 'manual',
  coverImage: '',
  spineImage: null,
  backImage: null,
  providerItemId: null,
  providerLink: '',
  pubDate: null,
  description: '',
  category: '',
  page: null,
  toc: null,
  dimensions: null,
};

/**
 * 도서 추가 페이지
 *
 * 학습 포인트:
 * - 여러 Custom Hook 조합하여 사용
 * - 단계별 UI 전환 (검색 → 등록 폼)
 * - 성공 시 페이지 이동
 * - Error Boundary로 에러 처리
 */
const AddBookPage = () => {
  const searchParams = useSearchParams();
  const initialStatus =
    searchParams.get('status') === 'reading' ? 'reading' : 'completed';
  const fromGrowingLibrary = searchParams.get('from') === 'room';
  const fromReadingStats = searchParams.get('from') === 'reading-stats';
  const libraryPath = fromGrowingLibrary ? '/library/room' : '/books';
  const router = useRouter();
  // 직접 등록은 검색과 다른 화면이다 — 주소에 남겨 뒤로 가기로 검색에 돌아올 수 있게 한다
  const isManual = searchParams.get('mode') === 'manual';
  const presetIsbn = searchParams.get('isbn');
  const presetTitle = searchParams.get('title');
  const {
    books,
    catalogBooks,
    isLoading: isSearching,
    resultQuery,
    error: searchError,
    search,
    goToPage,
    checkMore,
    currentPage,
    hasNext,
    needsCheck,
  } = useBookSearch();
  const {
    createBook,
    getBookByISBN,
    isLoading: isCreating,
    wasDemoBlocked,
  } = useBookCRUD();

  // 직접 등록 입력값. 검색어(?title=)가 있으면 제목칸을 채워 둔다 — 찾다가 없어서 온 것이므로
  const [manualDraft, setManualDraft] = useState<ManualBookDraft>(() => ({
    ...EMPTY_MANUAL_BOOK,
    title: searchParams.get('title') ?? '',
  }));
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  // 등록 폼의 "내가 모은 문장" — 책이 저장된 뒤 한 번에 저장한다(HJ, 2026-11-09)
  const [quoteDrafts, setQuoteDrafts] = useState<QuoteDraftInput[]>([]);
  const [lastQuery, setLastQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState<ProviderBook | null>(null);
  const [selectionTitle, setSelectionTitle] = useState<string | null>(null);
  const [presetSettled, setPresetSettled] = useState(false);
  const isOpeningPreset = Boolean(presetIsbn && !isManual && !presetSettled);
  const { isSubmitting: isSelectingBook, run: runSelection } = useSubmitLock();

  // 저장 완료 단계 — 검색/폼과 같은 방식으로 state 전환한다(라우트를 늘리지 않는다).
  // 완독일 때만 채워진다. 읽고싶어요·읽는 중은 예전처럼 서재로 보낸다.
  const [saved, setSaved] = useState<{
    book: Book;
    completedCount: number | null;
    readCount: number;
    status: BookFormData['status'];
  } | null>(null);
  // 연속 등록 — "한 권 더 기록"으로 연 다음 폼에 채울 직전 책의 상태·완독일
  const [carryOver, setCarryOver] = useState<CarryOver | null>(null);
  // 연속 등록 모드 — 켜면 결과 카드 없이 바로 검색 결과로. 다음 방문에도 기억한다
  const [continuousMode, setContinuousMode] = useLocalStorage(
    'page0127:continuous-add',
    false
  );

  // 저장 후처리(완독 권수 조회) 동안에도 폼을 잠근 채로 둔다.
  // createBook 의 finally 가 isCreating 을 먼저 내려버려서, 이 플래그가 없으면
  // 통계 왕복 동안 등록 버튼이 되살아나는데 완독 경로엔 토스트도 없다 →
  // 사용자는 아무 반응이 없으니 한 번 더 누른다. 재독이 같은 ISBN 으로 행을
  // 하나 더 만들어야 하므로 (user_id, isbn) 유니크 제약으로는 막을 수 없다.
  // 중요: createBook 이 풀리는 순간 useBookCRUD 의 finally 가 isCreating 을 내리므로,
  // 그 사이에 await 를 넣으면 버튼이 잠깐 살아나 이 방어가 무너진다.
  const [isFinishing, setIsFinishing] = useState(false);

  // 제출 잠금 — 누른 순간부터 저장·문장 저장·이동까지 한 번에 묶는다.
  // isCreating 은 createBook 이 끝나면 바로 풀려서, 그 뒤 await(문장 저장·서재 이동) 동안
  // 버튼이 되살아나 같은 책이 두 번 담길 수 있었다(2026-12-11 73권 연속 등록 회원).
  const { isSubmitting, run: runSubmit } = useSubmitLock();

  // 검색 결과 중 이미 서재에 있는 책(isbn·상품번호). "서재에 있음" 표시만 한다 —
  // 재독일 수 있으니 담기는 막지 않는다(고르면 지금처럼 재독/수정 창).
  const [ownedKeys, setOwnedKeys] = useState<Set<string>>(() => new Set());

  // 여러 권 한 번에 담기 — 선택은 "지금 보이는 쪽"과 따로 들고 있어야 쪽을 넘겨도 남는다.
  // 서점 결과만 고를 수 있다: 일괄 등록 API 가 ISBN 으로 서점에서 책을 다시 찾기 때문이다.
  const [picked, setPicked] = useState<Map<string, ProviderBook>>(
    () => new Map()
  );
  const [bulkOpen, setBulkOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // useCallback 필수: 이 페이지는 try/finally 때문에 React Compiler 가 건너뛰어
  // 자동 메모이제이션이 안 된다. 매 렌더 새 함수가 되면 검색창이 같은 검색을 반복한다.
  const handleSearch = useCallback(
    (query: string) => {
      setLastQuery(query.trim());
      return search(query);
    },
    [search]
  );

  // 직접 등록 화면으로 — 방금 찾던 제목을 들고 간다(ISBN 이면 ISBN 칸으로)
  const openManual = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('mode', 'manual');
    const digits = lastQuery.replace(/[\s-]/g, '');
    params.delete('title');
    if (/^\d{13}$/.test(digits)) {
      setManualDraft({ ...EMPTY_MANUAL_BOOK, isbn: digits });
    } else {
      setManualDraft({ ...EMPTY_MANUAL_BOOK, title: lastQuery });
      if (lastQuery) params.set('title', lastQuery);
    }
    router.push(`/books/add?${params}`);
  };

  const closeManual = () => {
    setQuoteDrafts([]);
    const params = new URLSearchParams(searchParams.toString());
    params.delete('mode');
    params.delete('title');
    const rest = params.toString();
    router.replace(rest ? `/books/add?${rest}` : '/books/add');
  };

  // 실험 1 심화: '/' 단축키로 언제든 검색창 포커스
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return; // 입력 중에는 무시
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus(); // useImperativeHandle 없이 DOM ref 직접 호출
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const visible = [...catalogBooks, ...books];
    if (visible.length === 0) return;
    let cancelled = false;
    bookApi
      .getOwnedKeys(
        visible.map((b) => ({ isbn: b.isbn, providerItemId: b.providerItemId }))
      )
      .then((keys) => {
        if (!cancelled) setOwnedKeys(new Set(keys));
      })
      // 표시는 보조 정보다 — 실패해도 검색·담기는 그대로 된다
      .catch(() => undefined);
    return () => {
      cancelled = true; // 결과가 바뀌면 늦게 온 이전 응답은 버린다
    };
  }, [books, catalogBooks]);

  // 중복 체크 모달 상태
  const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false);
  const [existingBook, setExistingBook] = useState<Book | null>(null);
  const [pendingBook, setPendingBook] = useState<ProviderBook | null>(null);
  // 직접 등록에서 같은 제목·저자를 찾았을 때 — 재독으로 담기를 고르면 이 입력으로 저장한다
  const [pendingManual, setPendingManual] = useState<BookFormData | null>(null);

  // 쪽수와 목차를 보강한다. 상세 조회에 실패하면 고른 검색 결과 그대로 폼을 연다.
  const loadBookDetail = async (book: ProviderBook) => {
    try {
      const detailed = await getBookDetail(book.isbn);
      // 상세가 없으면(204) 검색 결과 그대로 간다 — 오류가 아니다
      setSelectedBook(detailed ?? book);
    } catch (error) {
      console.error('상세 정보 조회 실패:', error);
      setSelectedBook(book);
      toast.error('상세 정보 조회에 실패했어요. 기본 정보로 진행할게요.');
    }
  };

  // 책 선택 시 중복 체크 + 상세 정보 조회
  const openBook = async (book: ProviderBook, hasDetail = false) => {
    // ISBN으로 기존 책 확인 (중복 등록 체크)
    // 상품번호도 함께 넘긴다 — isbn 만 보면 K코드로 담아 둔 같은 책을 못 알아보고
    // 중복 경고 없이 쌍둥이 행이 생긴다(2026-09-29 운영에서 3권 발생)
    const existingBooks = await getBookByISBN(book.isbn, book.providerItemId);

    if (existingBooks.length > 0) {
      // 기존 책이 있다면 모달 표시
      setExistingBook(
        withRemainingReadingCount(existingBooks[0], existingBooks)
      );
      setPendingBook(book);
      setDuplicateDialogOpen(true);
      return;
    }

    if (hasDetail) {
      setSelectedBook(book);
    } else {
      await loadBookDetail(book);
    }
  };

  const handleSelectBook = (book: ProviderBook) =>
    runSelection(async () => {
      setSelectionTitle(book.title);
      await openBook(book);
    });

  // 바코드로 읽은 ISBN — 검색 목록을 거치지 않고 그 책으로 바로 넘어간다.
  // 중복 확인은 목록에서 고른 것과 같은 길(openBook)을 탄다.
  const [isScanOpen, setIsScanOpen] = useState(false);
  // 검색으로 돌아올 때 채워 둘 값 — 바코드면 읽은 ISBN, 상세를 못 찾았으면 제목.
  // ?q= 는 전체 도서 검색에서 "서점에서 더 찾기"로 넘어온 검색어 — 채워 두면 검색창이
  // 400ms 디바운스로 바로 서점 검색을 돌린다(같은 검색어를 다시 치지 않게).
  const [searchPrefill, setSearchPrefill] = useState<string | null>(
    () => searchParams.get('q')?.trim().slice(0, 200) || null
  );
  const [searchDraft, setSearchDraft] = useState(searchPrefill ?? '');
  const prefillSearch = (query: string) => {
    setSearchPrefill(query);
    setSearchDraft(query);
  };
  const handleScanned = (isbn: string, source: 'camera' | 'photo') =>
    runSelection(async () => {
      setIsScanOpen(false);
      setSelectionTitle(null);
      prefillSearch(isbn);
      const book = await getBookDetail(isbn).catch(() => null);
      trackEvent('book_barcode_scan', { source, found: !!book });
      if (!book) {
        // 검색창에 ISBN 이 들어가 있으니 일반 검색 결과는 그대로 아래에 뜬다
        toast.error(
          `바코드(ISBN ${isbn})로 책을 찾지 못했어요. 제목으로 검색해 주세요.`
        );
        return;
      }
      await openBook(book, true);
    });

  // 통합 검색이나 책 정보에서 ISBN을 받아 등록 폼을 연다.
  // 받은 검색 결과와 ISBN 상세가 모두 없으면 제목으로 검색한다.
  const openPresetBook = useEffectEvent(
    async (isbn: string, title: string | null) => {
      try {
        const selection = getBookstoreSelection(isbn, title);
        if (selection) {
          await openBook(selection);
          return;
        }
        const book = await getBookDetail(isbn).catch(() => null);
        if (book) {
          await openBook(book, true);
          return;
        }
        prefillSearch(title || isbn);
      } finally {
        setPresetSettled(true);
      }
    }
  );

  // 주소의 isbn 은 처음 한 번만 연다. ref 로 막는 이유: 개발 모드 StrictMode 가
  // effect 를 두 번 돌려 상세 조회·중복 확인이 두 번 나가는 것을 막는다.
  // 등록을 마치고 "한 권 더 기록"으로 돌아왔을 때 같은 책이 다시 열리지 않게도 한다.
  const presetOpened = useRef(false);
  useEffect(() => {
    if (!presetIsbn || isManual || presetOpened.current) return;
    presetOpened.current = true;
    void openPresetBook(presetIsbn, presetTitle);
  }, [presetIsbn, presetTitle, isManual]);

  // 재독 선택 시 - 등록 폼 표시
  const handleReread = async () => {
    if (pendingManual && existingBook) {
      setDuplicateDialogOpen(false);
      const formData = pendingManual;
      setPendingManual(null);
      // 기존 직접 등록 책과 같은 isbn 으로 담아야 회독이 이어지고 검수 요청도 새로 안 생긴다
      await runSubmit(() => submitManual(formData, existingBook.isbn));
      return;
    }
    if (!pendingBook) return;

    await runSelection(async () => {
      setSelectionTitle(pendingBook.title);
      setDuplicateDialogOpen(false);
      await loadBookDetail(pendingBook);
      setPendingBook(null);
    });
  };

  // 수정 선택 시 - 기존 책 수정 페이지로 이동
  const handleEdit = () => {
    if (!existingBook) return;

    setDuplicateDialogOpen(false);
    toast.info('기존 책 수정 페이지로 이동할게요.');
    router.push(`/books/${existingBook.id}/edit`);
  };

  const handleSubmit = async (formData: BookFormData) => {
    if (!selectedBook) return;
    if (hasInvalidQuoteDraft(quoteDrafts)) {
      toast.error(`내가 모은 문장은 한 칸에 ${QUOTE_MAX_LENGTH}자까지예요.`);
      return;
    }
    await runSubmit(() => saveBook(selectedBook, formData));
  };

  // 직접 등록 저장 — 서지 정보 검증 → 표지 올리기 → 같은 저장 길(saveBook)
  const handleManualSubmit = (formData: BookFormData) =>
    runSubmit(async () => {
      if (hasInvalidQuoteDraft(quoteDrafts)) {
        toast.error(`내가 모은 문장은 한 칸에 ${QUOTE_MAX_LENGTH}자까지예요.`);
        return;
      }
      let values: ReturnType<typeof validateManualBook>;
      try {
        values = validateManualBook(manualDraft);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : '입력을 확인해 주세요.'
        );
        return;
      }
      // 같은 책을 또 직접 등록하려는지 — 직접 등록은 isbn 이 매번 새로 생겨 서버가 못 알아본다.
      // 확인을 못 하면(네트워크) 막지 않고 그대로 담는다.
      const mine: Book[] = await bookApi.getManualBooks().catch(() => []);
      const duplicate = findManualDuplicate(values, mine);
      if (duplicate) {
        setExistingBook(withRemainingReadingCount(duplicate, mine));
        setPendingBook(null);
        setPendingManual(formData);
        setDuplicateDialogOpen(true);
        return;
      }
      await submitManual(formData);
    });

  // 직접 등록 저장 본체. reuseIsbn: 재독으로 담을 때 기존 직접 등록 책의 isbn
  const submitManual = async (formData: BookFormData, reuseIsbn?: string) => {
    if (hasInvalidQuoteDraft(quoteDrafts)) {
      toast.error(`내가 모은 문장은 한 칸에 ${QUOTE_MAX_LENGTH}자까지예요.`);
      return;
    }
    let values: ReturnType<typeof validateManualBook>;
    try {
      values = validateManualBook(manualDraft);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '입력을 확인해 주세요.');
      return;
    }

    let coverImage = '';
    if (manualDraft.coverFile) {
      setIsUploadingCover(true);
      try {
        coverImage = await uploadManualCover(manualDraft.coverFile);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : '표지 사진을 올리지 못했어요.'
        );
        setIsUploadingCover(false);
        return;
      }
    }

    // 표지를 올린 뒤 저장이 시작되기 전 틈에 버튼이 살아나지 않도록 저장이 끝날 때 푼다
    try {
      await saveBook(
        {
          isbn: reuseIsbn || values.isbn || `manual:${crypto.randomUUID()}`,
          title: values.title,
          author: values.author,
          publisher: values.publisher,
          subTitle: null,
          source: 'manual',
          sourceUrl: values.source_url,
          coverImage,
          spineImage: null,
          backImage: null,
          providerItemId: null,
          providerLink: '',
          pubDate: null,
          description: '',
          category: '',
          page: null,
          toc: null,
          dimensions: null,
        },
        formData,
        { series_name: values.series_name, series_volume: values.series_volume }
      );
    } finally {
      setIsUploadingCover(false);
    }
  };

  const saveBook = async (
    selectedBook: ProviderBook,
    formData: BookFormData,
    manualSeries?: { series_name: string | null; series_volume: number | null }
  ) => {
    // 재독 횟수 계산 — existingBook 은 중복 다이얼로그를 취소해도 남아 있어서
    // ISBN 이 지금 저장하는 책과 같은지 함께 본다(자세한 근거는 resolveReadCount 주석)
    const readCount = resolveReadCount(existingBook, selectedBook.isbn);

    // 공급자 도서 정보 + 사용자 입력 데이터 결합.
    // 표지는 어댑터가 이미 최대 해상도로 맞춰 준다.
    const bookData = {
      isbn: selectedBook.isbn,
      source_url: selectedBook.sourceUrl,
      ...manualSeries,
      title: selectedBook.title,
      sub_title: selectedBook.subTitle,
      // 출처 표기(약관 의무)에 필요하다 — 화면이 books 를 직접 읽으므로 여기 같이 담는다
      source: selectedBook.source,
      provider_item_id: selectedBook.providerItemId,
      author: selectedBook.author,
      publisher: selectedBook.publisher,
      cover_image: selectedBook.coverImage,
      // 책등 이미지는 실제로 존재하는지 확인해야 하는데(최대 3초) 그 검증을 등록 전에
      // 기다리면 체감 등록 시간이 늘어난다. 등록을 먼저 끝내고 아래에서 백그라운드로 채운다.
      spine_image: null,
      description: selectedBook.description,
      pub_date: selectedBook.pubDate ?? undefined,
      category: selectedBook.category,
      page_count: selectedBook.page ?? undefined,
      read_count: readCount, // 재독 횟수
      ...formData,
    };

    // 책 등록
    const result = await createBook(bookData);

    if (result) {
      // 함께 적은 문장 — 책이 저장돼야 붙일 수 있어서 지금 저장한다. 실패해도 책 등록은 그대로다.
      if (quoteDrafts.some((draft) => draft.text.trim())) {
        const quoteResult = await addQuotesAction(
          result.isbn,
          quoteDrafts
        ).catch(() => ({
          ok: false as const,
          message: '문장을 저장하지 못했어요.',
        }));
        if (quoteResult.ok) {
          markLibraryChanged();
          trackEvent('quote_save', { edit: false, from: 'register' });
        }
        if (!quoteResult.ok)
          toast.error(
            `책은 등록했어요. ${quoteResult.message} 책 상세의 내가 모은 문장에서 다시 적어 주세요.`
          );
      }
      setQuoteDrafts([]);

      if (result.catalog_review_status === 'pending')
        toast.success(
          '기록을 저장했어요. 내 등록 요청에서 검수 상태를 확인할 수 있어요.'
        );
      // 활성화 계측 — 가입 다음 단계가 "첫 책을 꽂았다"이다.
      // 등록하면서 바로 완독으로 담는 경우가 흔한데, 그 흐름은 편집 화면을 거치지
      // 않으므로 여기서 세지 않으면 그 완독은 통째로 누락된다.
      trackEvent('book_add', {
        status: formData.status,
        read_count: readCount,
      });
      // 담으면서 한 줄 독후감을 같이 남겼는지 — 글은 보내지 않는다
      if (formData.one_line_review?.trim()) {
        trackEvent('review_save', { edit: false, from: 'register' });
      }
      if (formData.status === 'completed') {
        trackEvent('book_complete', {
          from: 'register',
          ...(fromReadingStats
            ? { location: 'blog_reading_stats_record' }
            : {}),
        });
      }

      // 상태 초기화
      setExistingBook(null);
      setCarryOver(toCarryOver(formData));
      // "한 권 더 기록"으로 검색 결과에 돌아왔을 때 방금 담은 책에 "서재에 있음"이 보이게
      setOwnedKeys((prev) =>
        new Set(prev)
          .add(result.isbn)
          .add(selectedBook.providerItemId ?? result.isbn)
      );

      // 책등 이미지 확인 — 등록을 막지 않도록 결과를 기다리지 않는다.
      // 서버에서 먼저 확인한다(fillMissingSpine → fillMissingSpineAction). 예전처럼 폰 브라우저가
      // 1200px 책등을 받아 보면 모바일 데이터·앱 내림에 끊겨 책등이 빠졌다(2026-11-04 엔시티피케이션).
      void fillMissingSpine(result);

      const next = afterSave({
        continuous: continuousMode,
        fromGrowingLibrary,
        status: formData.status,
      });

      if (next === 'library') {
        // 자라는 서재에서 왔으면 예전처럼 서재로 돌아가 선반에 놓이는 모습을 본다
        toast.success(
          formData.status === 'reading'
            ? '읽는 중인 책을 책상에 올려뒀어요.'
            : '읽고 싶은 책을 서재에 담았어요.'
        );
        // 서재로 넘어가는 동안 버튼이 되살아나지 않게 잠근 채 둔다 — 이 화면은 곧 사라진다
        setIsFinishing(true);
        router.push(libraryPath);
        return;
      }

      if (next === 'search') {
        // 연속 등록 모드 — 카드 없이 토스트만 띄우고 같은 검색 결과로 돌아간다.
        // 완독 권수 조회도 건너뛴다(카드 문구에만 쓰는 값이라 기다릴 이유가 없다).
        toast.success(
          `『${result.title}』 ${savedBookMessage(null, readCount, formData.status)}`
        );
        if (formData.status === 'completed')
          void notifyNewBadges(result.id, router.push);
        handleRecordAnother();
        return;
      }

      if (formData.status !== 'completed') {
        // 완독과 같은 결과 카드 — "한 권 더 기록"으로 이어서 담을 수 있게.
        // 예전엔 바로 서재로 보내서 읽는 중인 책을 여러 권 담으면 매번 처음부터였다.
        setSaved({
          book: result,
          completedCount: null,
          readCount,
          status: formData.status,
        });
        return;
      }

      // 여기부터는 완독 후처리 — 카드로 전환되기 전까지 폼을 잠근 상태로 유지한다
      setIsFinishing(true);

      // 완독 권수는 결과 문구에만 쓴다. 실패해도 카드는 떠야 하므로 막지 않는다.
      // 다만 catch 는 실질 방어선이 아니다 — getBookStats 는 DB·RLS 에러를 스스로 잡아
      // totalCompletedBooks: 0 을 반환하고 라우트가 200 으로 감싸므로, 여기로 throw 되는
      // 것은 네트워크·HTTP 실패뿐이다. 조회 실패의 실제 신호는 0 이고, 그것을 걸러내는
      // 것은 savedBookMessage 의 `< 1` 검사다.
      // 재독이면 savedBookMessage 가 회독 문구로 즉시 반환해 이 값을 버리므로,
      // 책 목록 전체를 가져오는 호출 자체를 건너뛴다(조건은 그 재독 분기의 반대).
      let completedCount: number | null = null;
      if (readCount <= 1) {
        try {
          const stats = await bookApi.getBookStats();
          completedCount = stats.totalCompletedBooks;
        } catch (err) {
          console.warn('완독 권수 조회 실패:', err);
        }
      }

      setSaved({
        book: result,
        completedCount,
        readCount,
        status: formData.status,
      });
      // 자라는 서재에서는 선반 모션이 끝난 뒤 같은 완독의 배지를 알린다.
      if (!fromGrowingLibrary) void notifyNewBadges(result.id, router.push);
      // 같은 배치에서 풀어야 한다 — setSaved 로 폼이 언마운트되는 렌더에 함께 커밋되므로
      // 버튼이 되살아나 보이는 중간 렌더가 없다. 반대로 여기서 풀지 않으면
      // `한 권 더 기록` 으로 돌아온 다음 폼의 등록 버튼이 죽은 채로 남는다.
      setIsFinishing(false);
    } else if (!wasDemoBlocked()) {
      toast.error('책을 꽂지 못했어요.');
    }
  };

  const togglePicked = (book: ProviderBook) => {
    if (!picked.has(book.isbn) && picked.size >= MAX_IMPORT_ROWS) {
      toast.error(`한 번에 ${MAX_IMPORT_ROWS}권까지 담을 수 있어요.`);
      return;
    }
    setPicked((prev) => toggleSelected(prev, book));
  };

  const pickAll = (list: ProviderBook[]) =>
    setPicked((prev) => {
      const next = new Map(prev);
      for (const book of list) {
        if (next.size >= MAX_IMPORT_ROWS) break;
        next.set(book.isbn, book);
      }
      return next;
    });

  const handleBulkSubmit = (options: BulkOptions) =>
    runSubmit(async () => {
      const list = [...picked.values()];
      try {
        // 책등은 브라우저가 진짜인지 확인한 것만 담는다(YES24 는 없는 책등도 200 을 준다).
        // 한 장당 최대 10초, 모두 동시에 확인한다.
        const spineOk = new Map(
          await Promise.all(
            list.map(
              async (book) =>
                [
                  book.isbn,
                  !!(await resolveSpineImageUrl(
                    book.spineImage,
                    BACKGROUND_SPINE_TIMEOUT_MS
                  )),
                ] as const
            )
          )
        );
        const payload = toBulkPayload(
          list,
          options,
          (book) => spineOk.get(book.isbn) ?? false,
          toKstDateKey(new Date())
        );
        const result = await bookImportApi.importBooks(payload);
        trackEvent('book_import', {
          source: 'search',
          rows: list.length,
          selected: payload.length,
          added: result.added,
          skipped: result.skipped,
          failed: result.failed,
        });

        const parts = [`${result.added}권을 담았어요`];
        if (result.skipped)
          parts.push(`${result.skipped}권은 이미 있어서 건너뛰었어요`);
        if (result.failed) parts.push(`${result.failed}권은 담지 못했어요`);
        if (result.added > 0) toast.success(parts.join(', ') + '.');
        else toast.error(parts.join(', ') + '.');

        // 담은 책·이미 있던 책에 "서재에 있음"이 붙게 — 실패한 책만 선택에 남긴다
        const failed = new Set(
          (result.omitted ?? [])
            .filter(({ reason }) => reason !== 'existing')
            .map(({ isbn }) => isbn)
        );
        setOwnedKeys((prev) => {
          const next = new Set(prev);
          for (const book of list) {
            if (failed.has(book.isbn)) continue;
            next.add(book.isbn);
            if (book.providerItemId) next.add(book.providerItemId);
          }
          return next;
        });
        setPicked(
          new Map(
            list.filter((b) => failed.has(b.isbn)).map((b) => [b.isbn, b])
          )
        );
        setBulkOpen(false);
      } catch (error) {
        // 체험 계정이면 인터셉터가 이미 안내했다
        if (!isDemoReadOnlyError(error))
          toast.error('책을 담지 못했어요. 잠시 후 다시 해 주세요.');
      }
    });

  const handleCancel = () => {
    setSelectedBook(null);
    // 다른 책을 고르러 간다 — 이 책에 적던 문장이 다음 책에 붙지 않게 비운다
    setQuoteDrafts([]);
  };

  const handleRecordAnother = () => {
    if (fromGrowingLibrary && saved) {
      void notifyNewBadges(saved.book.id, router.push);
    }
    setSaved(null);
    setSelectedBook(null);
    setManualDraft(EMPTY_MANUAL_BOOK);
    if (isManual) closeManual();
  };

  // 헤더 "도서 추가"(+)를 눌렀을 때 — 같은 주소라 페이지가 다시 마운트되지 않으므로
  // 신호를 받아 직접 초기화한다. 완독 결과 카드일 때만 "한 권 더 기록"과 같게 동작하고,
  // 입력 중에는 그대로 둔다 — 실수로 눌러 적던 기록이 날아가지 않게(2026-11-24 HJ).
  // useEffectEvent: 리스너는 한 번만 달고, 실행 시점의 최신 saved 를 읽는다.
  const onNewBookEntry = useEffectEvent(() => {
    if (saved) handleRecordAnother();
  });
  useEffect(() => onNewBookEntryRequest(() => onNewBookEntry()), []);

  // 이 쪽에서 고를 수 있는 책 = 서재에 없는 서점 결과
  const pickableBooks = books.filter((b) => !isOwnedBook(b, ownedKeys));
  const offers = seriesOffers(books, ownedKeys);
  const isConfirmingBook = duplicateDialogOpen && pendingBook !== null;
  const showSearch =
    !saved &&
    !isManual &&
    !selectedBook &&
    !isOpeningPreset &&
    !isSelectingBook &&
    !isConfirmingBook;
  const openingTitle = isOpeningPreset ? presetTitle : selectionTitle;
  // 새 검색어를 입력한 순간부터 디바운스 전에도 이전 결과를 고를 수 없게 한다.
  const draftQuery = searchDraft.trim();
  const searchPending =
    isSearching || (!!draftQuery && draftQuery !== lastQuery);
  const showResults = !searchPending && resultQuery === lastQuery;

  return (
    <ErrorBoundary>
      <SignupTracker
        location={fromReadingStats ? 'blog_reading_stats_record' : undefined}
      />
      <PageContainer>
        <div className='mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2'>
          <h1 className='heading-1'>책 추가</h1>
          <div className='flex flex-wrap items-center gap-4'>
            <Link
              href='/books/requests'
              className='text-sm text-primary underline'
            >
              내 등록 요청
            </Link>
            <Link
              href='/books/import'
              className='text-sm text-text-subtle underline underline-offset-4'
            >
              여러 권 한 번에 담기
            </Link>
          </div>
        </div>

        {saved ? (
          <BookSavedCard
            title={saved.book.title}
            coverImage={saved.book.cover_image}
            oneLineReview={saved.book.one_line_review}
            rating={saved.book.rating}
            isLifeBook={saved.book.is_life_book}
            completedCount={saved.completedCount}
            readCount={saved.readCount}
            status={saved.status}
            onGoToLibrary={() => {
              router.push(
                fromGrowingLibrary
                  ? `${libraryPath}?placedBook=${encodeURIComponent(saved.book.id)}`
                  : libraryPath
              );
            }}
            onRecordAnother={handleRecordAnother}
          />
        ) : isManual ? (
          /* 직접 등록 — 검색·바코드 없이 책 정보와 독서 기록을 한 폼에서 */
          <BookRegistrationForm
            book={EMPTY_PROVIDER_BOOK}
            heading='직접 등록'
            carryOver={carryOver}
            bookSection={
              <ManualBookFields value={manualDraft} onChange={setManualDraft} />
            }
            fromRoom={fromGrowingLibrary}
            initialStatus={initialStatus}
            onSubmit={handleManualSubmit}
            quotesSection={
              <QuoteDraftsField value={quoteDrafts} onChange={setQuoteDrafts} />
            }
            onCancel={closeManual}
            isLoading={
              isSubmitting || isUploadingCover || isCreating || isFinishing
            }
          />
        ) : isOpeningPreset || isSelectingBook ? (
          <BookLoading
            label={
              openingTitle
                ? `『${openingTitle}』 정보를 불러오는 중이에요…`
                : '고른 책을 불러오는 중이에요…'
            }
            className='min-h-10'
            delayed
          />
        ) : selectedBook ? (
          <BookRegistrationForm
            book={selectedBook}
            fromRoom={fromGrowingLibrary}
            heading={fromGrowingLibrary ? '독서 기록' : undefined}
            initialStatus={initialStatus}
            carryOver={carryOver}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            quotesSection={
              <QuoteDraftsField value={quoteDrafts} onChange={setQuoteDrafts} />
            }
            isLoading={isSubmitting || isCreating || isFinishing}
          />
        ) : null}

        {/* 검색창을 유지해 취소하거나 연속 등록할 때 입력값과 결과를 그대로 보여 준다. */}
        <div hidden={!showSearch} className='space-y-6'>
          {/* 검색 입력 */}
          <div className='space-y-1.5'>
            <BookSearchInput
              // 미리 채울 값이 바뀔 때마다(스캔·책 정보) 그 값을 채운 새 검색창으로 다시 마운트한다
              key={searchPrefill ?? 'search'}
              initialQuery={searchPrefill ?? undefined}
              ref={searchInputRef}
              onSearch={handleSearch}
              onQueryChange={setSearchDraft}
              isLoading={isSearching}
              onScanClick={() => setIsScanOpen(true)}
            />
            {/* 안내 자리를 고정해 검색이 시작되거나 끝나도 아래 버튼이 움직이지 않는다. */}
            <div className='h-8'>
              {searchPending && (
                <BookLoading
                  label='서점에서 책을 찾는 중…'
                  className='h-full rounded-lg bg-primary/10 px-2 text-xs font-medium text-primary sm:text-sm'
                />
              )}
            </div>

            {/* 연속 등록 — 시리즈처럼 여러 권을 한 권씩 담을 때 결과 카드를 건너뛴다(2026-12-11) */}
            <div className='flex items-center justify-between gap-4 rounded-2xl bg-sunken px-4 py-3'>
              <div className='space-y-0.5'>
                <Label htmlFor='continuous-add'>연속 등록</Label>
                <p className='text-xs text-text-subtle'>
                  켜 두면 등록 후 결과 카드 없이 바로 이 검색 결과로 돌아와요.
                </p>
              </div>
              <Switch
                id='continuous-add'
                checked={continuousMode}
                onCheckedChange={setContinuousMode}
              />
            </div>
          </div>

          {showResults && catalogBooks.length > 0 && (
            <section className='space-y-3'>
              <h2 className='text-sm font-medium'>
                검수 승인된 직접 등록 도서
              </h2>
              <div className='divide-y divide-line-soft border-t border-line'>
                {catalogBooks.map((book) => (
                  <BookSearchResultCard
                    key={book.isbn}
                    book={book}
                    onSelect={handleSelectBook}
                    addOnTitle
                    isOwned={isOwnedBook(book, ownedKeys)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 검색 결과 — 행 리스트를 카드 하나에 담는다 */}
          {showResults && books.length > 0 && (
            <div className='space-y-3'>
              <div className='flex flex-wrap items-baseline justify-between gap-x-3'>
                <p className='text-sm text-text-subtle'>
                  서점 검색 결과 {books.length}권
                </p>
                {/*
                    검색 결과는 공급자 데이터를 그대로 보여주는 화면이라 출처 표기가
                    필요하다(약관 의무). 결과마다 붙이면 시끄러우므로 목록에 한 줄로 둔다.
                    첫 결과의 출처를 쓴다 — 한 번의 검색은 한 공급자에서만 온다.
                  */}
                <BookSourceCredit
                  source={books[0]?.source}
                  providerItemId={books[0]?.providerItemId}
                  isbn={books[0]?.isbn ?? ''}
                />
              </div>
              {/* 여러 권 한 번에 담기 — 이 쪽의 서재에 없는 책을 모두 고르거나 하나씩 고른다 */}
              <SelectionBar
                label='여러 권 한 번에 담기'
                toggleAllLabel='이 쪽 모두 선택'
                countLabel={`${picked.size}권 선택`}
                selectedCount={
                  pickableBooks.filter((b) => picked.has(b.isbn)).length
                }
                selectableCount={pickableBooks.length}
                onToggleAll={() =>
                  pickableBooks.every((b) => picked.has(b.isbn))
                    ? setPicked((prev) => {
                        const next = new Map(prev);
                        for (const b of pickableBooks) next.delete(b.isbn);
                        return next;
                      })
                    : pickAll(pickableBooks)
                }
                toggleAllDisabled={isSubmitting}
                hint={
                  picked.size > 0 ? (
                    '다른 쪽으로 넘겨도 선택이 유지돼요.'
                  ) : (
                    <>
                      <span className='md:hidden'>제목이나 </span>
                      표지를 눌러도 선택할 수 있어요.
                    </>
                  )
                }
              >
                {picked.size > 0 && (
                  <Button
                    size='sm'
                    variant='ghost'
                    onClick={() => setPicked(new Map())}
                    disabled={isSubmitting}
                  >
                    선택 해제
                  </Button>
                )}
                <Button
                  size='sm'
                  onClick={() => setBulkOpen(true)}
                  disabled={picked.size === 0 || isSubmitting}
                >
                  한 번에 담기
                </Button>
              </SelectionBar>

              {/* 같은 시리즈가 2권 이상 보이면 한 번에 고르는 버튼(seriesKey — 제목 끝 권 번호+저자) */}
              {offers.length > 0 && (
                <div className='flex flex-wrap gap-2'>
                  {offers.map((offer) => (
                    <Button
                      key={offer.key}
                      size='sm'
                      variant='outline'
                      onClick={() => pickAll(offer.books)}
                      disabled={
                        isSubmitting ||
                        offer.books.every((b) => picked.has(b.isbn))
                      }
                    >
                      『{offer.books[0].title}』 등 같은 시리즈{' '}
                      {offer.books.length}권 선택
                    </Button>
                  ))}
                </div>
              )}

              <div className='divide-y divide-line-soft border-t border-line'>
                {books.map((book) => (
                  <BookSearchResultCard
                    key={book.isbn}
                    book={book}
                    onSelect={handleSelectBook}
                    isOwned={isOwnedBook(book, ownedKeys)}
                    selection={{
                      checked: picked.has(book.isbn),
                      onToggle: () => togglePicked(book),
                      disabled: isSubmitting,
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* 같은 검색어의 쪽 넘김에 실패하면 해당 검색어의 직전 결과를 남긴다. */}
          {!searchPending && searchError && (
            <p role='alert' className='text-center text-sm text-destructive'>
              {searchError}
            </p>
          )}

          {showResults && (currentPage > 1 || hasNext || needsCheck) && (
            <BookSearchPagination
              currentPage={currentPage}
              hasNext={hasNext}
              needsCheck={needsCheck}
              failed={!!searchError}
              onPageChange={goToPage}
              onCheckMore={checkMore}
            />
          )}

          {/* 검색 결과 없음 */}
          {!searchPending &&
            !searchError &&
            !needsCheck &&
            books.length === 0 &&
            catalogBooks.length === 0 && (
              <p className='text-center text-muted-foreground'>
                {lastQuery
                  ? `'${lastQuery}'(으)로 찾은 책이 없어요`
                  : '도서 제목을 검색해주세요'}
              </p>
            )}

          {/* 직접 등록 입구 — 검색을 먼저 해 보고, 없을 때 내려오는 자리라 결과 아래에 둔다 */}
          {!searchPending && (
            <div className='flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-t border-line pt-5 text-sm text-text-subtle'>
              <span>찾는 책이 없나요?</span>
              <Button type='button' variant='outline' onClick={openManual}>
                직접 등록하기
              </Button>
            </div>
          )}
        </div>
      </PageContainer>

      <BarcodeScanDialog
        open={isScanOpen}
        onOpenChange={setIsScanOpen}
        onDetected={handleScanned}
      />

      <BulkAddDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        count={picked.size}
        isLoading={isSubmitting}
        onSubmit={(options) => void handleBulkSubmit(options)}
      />

      {/* 중복 책 발견 모달 */}
      {existingBook && (pendingBook || pendingManual) && (
        <DuplicateBookDialog
          open={duplicateDialogOpen}
          onOpenChange={setDuplicateDialogOpen}
          existingBook={existingBook}
          bookTitle={pendingBook?.title ?? existingBook.title}
          onReread={handleReread}
          onEdit={handleEdit}
        />
      )}
    </ErrorBoundary>
  );
};

const AddBookEntry = () => {
  const searchParams = useSearchParams();
  // 같은 페이지의 ISBN 주소를 뒤로/앞으로 탐색할 때도 해당 책을 연다.
  return <AddBookPage key={searchParams.get('isbn')} />;
};

const AddBookRoute = () => (
  <Suspense
    fallback={
      <BookLoading label='책 추가 화면을 준비하고 있어요…' className='py-10' />
    }
  >
    <AddBookEntry />
  </Suspense>
);
export default AddBookRoute;
