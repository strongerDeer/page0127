'use client';

import {
  type CSSProperties,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { StatePanel } from '@repo/ui';
import { CoverImage, isPreOptimizedImageSrc, ReadCountBadge } from '@repo/ui';
import { ChevronDown } from 'lucide-react';

import { PrivateBookRecordingGuard } from '@/shared/lib/analytics/PrivateBookRecordingGuard';

import {
  isRated,
  isTopRated,
  PRIVATE_BOOK_TITLE,
  toCoverSource,
  toSpineSource,
} from '@/entities/book';
import { COVER_BLEED, coverFrame } from '@/entities/book/model/coverFrame';
import {
  bindingBackground,
  bindingForSlot,
  SPINE_DEPTH,
} from '@/entities/book/model/spinePresentation';
import { isSpineShaped } from '@/entities/book/model/spineShape';
import { FallbackBookCover } from '@/entities/book/ui/FallbackBookCover';
import { PrivateBookLock } from '@/entities/book/ui/PrivateBookLock';
import { TitleSpine } from '@/entities/book/ui/TitleSpine';
import { useShelfImage } from '@/entities/book/ui/useShelfImage';

import {
  BOOKEND_PX,
  countShelfItemsAfterBatches,
  NARROW_SHELF_GUESS_PX,
  packShelfRows,
  SHELF_ROW_GAP,
  SHELF_ROW_HEIGHT,
  shelfHeightPx,
  shelfItemDimensions,
  shelfSpinePresentation,
  TRAILING_SLOT_PX,
} from '../model/shelfRows';
import { tooltipShift } from '../model/tooltipShift';
import { DeferredShelfImage } from './DeferredShelfImage';
import { observeCoverShadows } from './observeCoverShadows';

import type { Book } from '@/entities/book';

import styles from './PublicBookShelf.module.css';

/**
 * 이 권수를 넘으면 보이는 단만 그린다(가상화).
 *
 * 그 아래는 지금처럼 전부 그린다 — 대부분의 서재가 여기 속한다. 가상화하면 화면 밖 책은
 * DOM 에 없어서 브라우저 찾기(Ctrl+F)·화면낭독기 목록에서 빠지는데, 수백 권까지는 전부
 * 그려도 충분히 빠르다(2026-11-20 측정: 1,000권 전체 보기 검색 반응 0.09초).
 */
const VIRTUALIZE_MIN_ITEMS = 300;

const ShelfCoverImage = ({
  w,
  h,
  ...props
}: React.ComponentProps<typeof CoverImage> & { w: number; h: number }) => {
  const [aspect, setAspect] = useState<number>();
  const { left, top, width, height } = coverFrame(w, h, aspect);
  return (
    <div className={styles.coverFace} style={{ left, top, width, height }}>
      <CoverImage
        {...props}
        alt={props.alt}
        style={{ transform: 'scale(' + COVER_BLEED + ')' }}
        onLoad={({ currentTarget: img }) => {
          if (img.naturalHeight)
            setAspect(img.naturalWidth / img.naturalHeight);
        }}
      />
    </div>
  );
};

// 표지는 포인터가 잠시 머문 책만 불러온다. 선반 전체를 다시 그리지 않는다.
const SpinePreview = ({
  book,
  height,
}: {
  book: ShelfBook;
  height: number;
}) => {
  const [requested, setRequested] = useState(false);
  const [ready, setReady] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <span
      className={styles.previewTarget}
      data-preview-width={Math.ceil(height * 0.72)}
      aria-hidden
      onPointerEnter={(event) => {
        if (requested || event.pointerType !== 'mouse') return;
        cancel();
        timer.current = setTimeout(() => setRequested(true), 100);
      }}
      onPointerLeave={cancel}
    >
      {requested && (
        <span className={styles.previewFace} data-ready={ready || undefined}>
          <CoverImage
            {...toCoverSource(book)}
            alt=''
            width={146}
            height={216}
            onLoad={() => setReady(true)}
          />
        </span>
      )}
    </span>
  );
};

const ShelfSpineImage = ({
  alt,
  pending,
  volumeWidth,
  volumeHeight,
  ...props
}: React.ComponentProps<typeof Image> & {
  src: string;
  pending: boolean;
  volumeWidth: number;
  volumeHeight: number;
}) => {
  const { ref, result } = useShelfImage<HTMLImageElement>(
    'spine',
    pending ? props.src : null
  );
  const binding =
    result && typeof result !== 'string'
      ? bindingForSlot(result, volumeWidth, volumeHeight)
      : undefined;
  return (
    <Image
      {...props}
      alt={alt}
      ref={ref}
      style={binding ? { background: bindingBackground(binding) } : undefined}
    />
  );
};

/** 서버는 책장 폭을 모른다 — 데스크톱 책장 폭으로 가정하고 첫 단들을 나눈다 */
const DEFAULT_SHELF_WIDTH = 1100;

// 보통 크기의 책장에는 가상 스크롤 런타임이 필요 없다.
const VirtualShelfRows = lazy(() =>
  import('./VirtualShelfRows').then((m) => ({ default: m.VirtualShelfRows }))
);

type ShelfBook = Pick<
  Book,
  | 'id'
  | 'title'
  | 'author'
  | 'cover_image'
  | 'shelf_spine'
  | 'shelf_spine_color'
  | 'spine_image'
  | 'provider_item_id'
  | 'thickness_mm'
  | 'shelf_series_thickness_mm'
  | 'shelf_cover_aspect'
  | 'shelf_height_mm'
  | 'is_public'
  | 'is_masked'
  | 'catalog_review_status'
  | 'rating'
  | 'is_life_book'
  | 'read_count'
>;

type PublicBookShelfProps<T extends ShelfBook> = {
  books: T[];
  isOwner?: boolean;
  /** 책 클릭 시 이동할 URL
   *  - 공개서재: `/${username}/${book.id}`
   *  - 대시보드: `/books/${book.id}` (기본값)
   */
  bookHref?: (book: T) => string | null;
  username?: string;
  /** 대시보드처럼 카드 안에 들어갈 때 사용하는 조밀한 선반 */
  compact?: boolean;
  /** 일반 서재에서 확인된 실물 두께로 칸을 잡고 책등 그림의 원본 비율을 지킨다. */
  physicalSpines?: boolean;
  /** 일반 책등 보기에서 링크 칸까지 실물 책등 폭으로 배치한다. */
  naturalSpines?: boolean;
  /** 선반 끝에 책갈피를 달고 꽂을 읽는 중인 책 */
  readingBooks?: T[];
  /** 마지막 단 오른쪽 아래 연도 명판 (장식) */
  plateLabel?: string;
  /**
   * 마지막 책 다음 칸에 세울 것 (예: 주인에게만 보이는 점선 "도서 추가" 빈칸).
   *
   * 선반은 무엇을 세울지 모른다 — 누구에게 보일지는 isOwner 를 아는 쪽(LibraryView)이 정해
   * 만들어 넣는다. 선반이 "도서 추가"라는 기능까지 알게 되면 렌더링만 하는 역할이 흐려진다.
   */
  trailingSlot?: ReactNode;
  /**
   * 같은 값이 이어지는 책들의 첫 권 앞에 북엔드(이름·권수 정사각 블록)를 세운다.
   * 예: 정렬 "분야순"에서 분야 이름. 묶는 순서는 부르는 쪽이 정해 넘긴다 — 선반은 이어진 칸만 센다.
   */
  groupBy?: (book: T) => string;
  /**
   * 처음엔 앞의 몇 단(PC 3단·폰 4단)만 그리고, "더 보기"를 누를 때마다 정확히 100권씩 펼친다
   * (HJ 2026-12-03 — 몇 년 치를 한 번에 넣은 서재도 있어서. 그 전 11/30 A안은 나머지를 한 번에 펼쳤다).
   * 버튼 글자는 실제로 늘어날 권수를 그대로 쓴다 — 마지막 묶음은 "나머지 N권 모두 보기".
   *
   * 왜: 서재는 책이 늘기만 한다. 전부 그리면 DOM·hydration 이 책 수에 비례해 늘고,
   * 정면 표지가 lazy 범위 안에 몰리면 이미지도 크게 는다(방문자 전체 보기 1.1MB).
   * 데이터는 이미 브라우저에 있으니 서버를 다시 부르지 않는다 — 그리는 양만 줄인다.
   */
  paginate?: boolean;
  /**
   * true 면 표지·책등 이미지를 화면 가까이(300px) 와서야 받는다(DeferredShelfImage).
   *
   * 왜: 크롬의 loading="lazy" 는 화면에서 1250~2500px 앞까지 미리 받는다. 내 서재는 첫 화면에
   * 보이는 표지가 0장인데 표지 15장·책등 34장(355KB)을 첫 로드에 받았다(2026-12-14 맥 실측).
   * 화질(사본 크기)은 그대로 두고 받는 시점만 늦춘다. 첫 화면에 책장이 바로 보이는 곳은
   * 하이드레이션 뒤에야 그려지므로 켜지 않는다 — 기본값은 false.
   */
  deferOffscreenImages?: boolean;
};

type Bookend = { label: string; count: number };

/** 이어진 같은 값마다 첫 권의 순번 → 북엔드. 순서를 바꾸지 않고 경계만 찾는다 */
export const findBookends = <T,>(
  books: T[],
  groupBy: (book: T) => string
): Map<number, Bookend> => {
  const bookends = new Map<number, Bookend>();
  let current: Bookend | null = null;
  books.forEach((book, index) => {
    const label = groupBy(book);
    if (current && current.label === label) {
      current.count += 1;
      return;
    }
    current = { label, count: 1 };
    bookends.set(index, current);
  });
  return bookends;
};

/**
 * 책장(선반) 렌더러
 *
 * 학습 포인트:
 * - 필터 로직은 DashboardBookList가 담당
 * - 이 컴포넌트는 렌더링만 — 단일 책임 원칙
 * - rating 5점: 표지(cover_image), 나머지: 책등(spine_image)
 */
export const PublicBookShelf = <T extends ShelfBook>({
  books,
  bookHref,
  username,
  isOwner = false,
  compact = false,
  physicalSpines = false,
  naturalSpines = false,
  readingBooks = [],
  plateLabel,
  trailingSlot,
  groupBy,
  paginate = false,
  deferOffscreenImages = false,
}: PublicBookShelfProps<T>) => {
  const [failedSpines, setFailedSpines] = useState<Record<string, string[]>>(
    {}
  );
  // 본인만 볼 수 있는 원본은 외부 판형 분석에 보내지 않고 로드된 그림에서 잰다.
  const [privateAspects, setPrivateAspects] = useState<Map<string, number>>(
    () => new Map()
  );
  const shelfId = useId();
  const shelfRef = useRef<HTMLDivElement>(null);
  const [shelfWidth, setShelfWidth] = useState(DEFAULT_SHELF_WIDTH);
  // 실제 폭을 재기 전(서버 렌더·첫 그림)인지 — 그동안은 PC·폰 두 폭을 어림해 CSS 로 나눠 감춘다
  const [measured, setMeasured] = useState(false);
  // "더 보기"를 몇 번 눌렀는지. 목록이 바뀌면(필터·탭) 다시 접는다 —
  // effect 대신 렌더 중에 이전 값과 비교하는 React 권장 패턴(렌더 한 번 덜 함)
  // 배열 주소가 아니라 책 id 들로 비교한다 — 부모가 같은 목록을 새 배열로 다시 만들어도 펼친 채로 둔다
  const booksKey = books.map((book) => book.id).join(',');
  const [batches, setBatches] = useState(0);
  // 키보드로 "더 보기"를 눌렀을 때 새로 나타난 첫 책의 순번 — 버튼이 사라져도 초점이 갈 곳을 잃지 않게
  const focusIndexRef = useRef<number | null>(null);
  const [pagedKey, setPagedKey] = useState(booksKey);
  if (pagedKey !== booksKey) {
    setPagedKey(booksKey);
    setBatches(0);
  }

  // 펼친 뒤 그 책으로 초점을 옮긴다. DOM 에 그려진 다음이어야 하므로 effect 에서 한다
  useEffect(() => {
    const index = focusIndexRef.current;
    if (batches === 0 || index === null) return;
    focusIndexRef.current = null;
    const item = shelfRef.current?.querySelectorAll(':scope > ul > li')[index];
    item?.querySelector<HTMLElement>('a, [tabindex="0"]')?.focus();
  }, [batches]);

  // 단 나누기는 책장 폭에 달렸다 — 창 크기가 바뀌면 다시 나눈다
  useLayoutEffect(() => {
    const shelf = shelfRef.current;
    if (!shelf) return;
    const observer = new ResizeObserver(([entry]) => {
      setShelfWidth(Math.round(entry.contentRect.width));
      setMeasured(true);
    });
    observer.observe(shelf);
    return () => observer.disconnect();
  }, []);

  const getHref = (book: T) => {
    if (bookHref) return bookHref(book);
    if (username) return `/${username}/${book.id}`;
    return `/books/${book.id}`;
  };

  const onSpineFail = (bookId: string, failedSrc: string) => {
    setFailedSpines((prev) => ({
      ...prev,
      [bookId]: [...(prev[bookId] ?? []), failedSrc],
    }));
  };

  if (books.length === 0 && readingBooks.length === 0) {
    return <StatePanel message='조건에 맞는 책이 없어요.' />;
  }

  // 북엔드는 완독 책끼리만 — 끝에 붙는 읽는 중 책은 묶음에 넣지 않는다
  const bookends = groupBy ? findBookends(books, groupBy) : new Map();

  // 읽는 중인 책은 선반 끝에 — 책장만 봐도 "지금 읽고 있는 책"이 보이게
  const shelfItems = [
    ...books.map((book, index) => ({
      book,
      tipId: `${shelfId}-tip-${index}`,
      isReading: false,
      bookend: bookends.get(index) as Bookend | undefined,
    })),
    ...readingBooks.map((book, index) => ({
      tipId: `${shelfId}-reading-tip-${index}`,
      book,
      isReading: true,
      bookend: undefined,
    })),
  ];

  // 말풍선을 띄울 때 실제 위치를 재서 책장 밖으로 나가는 만큼 안쪽으로 민다
  const placeTip = (event: React.SyntheticEvent<HTMLElement>) => {
    const tip =
      event.currentTarget.querySelector<HTMLElement>('[role="tooltip"]');
    const shelf = shelfRef.current;
    if (!tip || !shelf) return;
    tip.style.setProperty('--tip-shift', '0px');
    const shift = tooltipShift(
      tip.getBoundingClientRect(),
      shelf.getBoundingClientRect()
    );
    tip.style.setProperty('--tip-shift', `${shift}px`);
    const target = event.currentTarget.querySelector<HTMLElement>(
      '[data-preview-width]'
    );
    if (target) {
      const rect = target.getBoundingClientRect();
      const center = (rect.left + rect.right) / 2;
      const half = Number(target.dataset.previewWidth) / 2;
      const offset = tooltipShift(
        { left: center - half, right: center + half },
        shelf.getBoundingClientRect()
      );
      target.style.setProperty('--preview-shift', `${offset}px`);
    }
  };

  // 화면 밖 이미지를 늦출 때만 감싼다 — 꺼져 있으면 지금처럼 이미지 태그를 바로 그린다
  const deferImage = (kind: 'cover' | 'spine', image: ReactNode) =>
    deferOffscreenImages ? (
      <DeferredShelfImage kind={kind}>{image}</DeferredShelfImage>
    ) : (
      image
    );

  const size = compact ? 'compact' : 'normal';
  const dimensions = (book: T) => {
    if (isOwner && book.is_public !== true && !book.is_masked &&
      !isTopRated(book.rating, book.is_life_book)) {
      const source = toSpineSource(book);
      const src = [source.src, source.fallbackSrc].find(
        (url) => url && !failedSpines[book.id]?.includes(url)
      );
      const ratio = src && privateAspects.get(src);
      if (ratio) {
        const volumeWidth = shelfHeightPx(book, size) * ratio;
        return {
          volumeWidth,
          itemWidth: physicalSpines && naturalSpines ? volumeWidth : Math.max(24, volumeWidth),
        };
      }
    }
    return shelfItemDimensions(book, size, physicalSpines, naturalSpines);
  };
  const renderItem = (
    { book, isReading, bookend, tipId }: (typeof shelfItems)[number],
    // 첫 그림에서만 쓰는 폰용 숨김 — 실제 폭을 재면 visibleCount 가 정확해져 빠진다
    narrowHidden = false
  ) => {
    // 최고 평가(5점·인생책)만 표지를 크게 세우고 나머지는 책등으로 꽂는다
    const isMasked =
      book.is_masked === true || (!isOwner && book.is_public !== true);
    const privateOwnerBook = !isMasked && book.is_public !== true;
    const isCoverView = !isMasked && isTopRated(book.rating, book.is_life_book);
    // 표지는 CoverImage 가 YES24 → Storage 사본 → 이미지 없음 순으로 대체한다.
    // 책등도 작은 사본과 저장된 사본을 시도한 뒤 제목을 조판한다.
    const spineSource = toSpineSource(book);
    const renderedSpine = [spineSource.src, spineSource.fallbackSrc].find(
      (src) => src && !failedSpines[book.id]?.includes(src)
    );
    // 회독은 배지로만 표시하고 판형은 그대로 둔다.
    const isReread = !isMasked && book.read_count > 1;

    const titleCover =
      book.is_public &&
      !isMasked &&
      !renderedSpine &&
      !isCoverView &&
      !book.shelf_spine_color
        ? toCoverSource(book)
        : null;
    const href = isMasked ? null : getHref(book);
    const privateLabel = isMasked
      ? PRIVATE_BOOK_TITLE
      : book.catalog_review_status && book.catalog_review_status !== 'approved'
        ? '검수 중'
        : '나만 보기';
    const quilt = (
      <div data-quilt className={`${styles.quilt} ${styles.spine}`}>
        <span className='sr-only'>{PRIVATE_BOOK_TITLE}</span>
      </div>
    );

    // 이미지 요청 크기의 힌트. 선반에서 차지하는 폭과 높이는 bookStyle이 정한다.
    const imageBox = {
      width: isCoverView ? 170 : 50,
      height: 240,
    };

    const { volumeWidth, itemWidth } = dimensions(book);
    const privatePhoto = privateOwnerBook && !isCoverView && !!renderedSpine;
    const widenSpine =
      (physicalSpines || privatePhoto) && !isCoverView && itemWidth > volumeWidth;
    const itemClassName = [
      styles.item,
      !isCoverView && styles.spineItem,
      privatePhoto && styles.privatePhoto,
      widenSpine && styles.spineHitTarget,
      isCoverView && styles.coverItem,
    ]
      .filter(Boolean)
      .join(' ');
    const binding =
      physicalSpines &&
      !isMasked &&
      !isCoverView &&
      renderedSpine &&
      renderedSpine === spineSource.src
        ? shelfSpinePresentation(book).binding
        : undefined;
    const volumeHeight = shelfHeightPx(book, size);
    const bookStyle = {
      '--volume-height': volumeHeight + 'px',
      '--volume-width': volumeWidth + 'px',
      '--item-width': widenSpine ? itemWidth + 'px' : undefined,
      '--spine-background': binding ? bindingBackground(binding) : undefined,
      '--spine-depth': privatePhoto ? 0.28 : SPINE_DEPTH,
    } as CSSProperties;
    const itemBody = (
      <>
        {isMasked ? (
          quilt
        ) : isCoverView ? (
          deferImage(
            'cover',
            <ShelfCoverImage
              key={book.cover_image}
              w={volumeWidth}
              h={volumeHeight}
              {...toCoverSource(book)}
              {...imageBox}
              // sizes 를 주지 않는다 — 폭이 고정이라 next/image 가 1x·2x 두 후보만 만든다.
              // sizes 를 주면 후보 15개(16~3840w)가 표지마다 HTML 에 실리는데,
              // YES24 loader 가 어차피 M·L 둘 중 하나로 접어서 고르는 결과는 같다.
              alt={book.title}
              fallback={
                <div className={`${styles.noImage} ${styles.cover}`}>
                  <FallbackBookCover title={book.title} author={book.author} />
                </div>
              }
            />
          )
        ) : renderedSpine ? (
          deferImage(
            'spine',
            <ShelfSpineImage
              pending={
                physicalSpines &&
                !!book.is_public &&
                !isMasked &&
                (!book.shelf_spine || renderedSpine !== spineSource.src)
              }
              volumeWidth={volumeWidth}
              volumeHeight={volumeHeight}
              key={renderedSpine}
              src={renderedSpine}
              {...imageBox}
              alt={book.title}
              unoptimized={isPreOptimizedImageSrc(renderedSpine)}
              onError={() => onSpineFail(book.id, renderedSpine)}
              onLoad={({ currentTarget }) => {
                // YES24의 회색 대체 그림(420×600) 대신 저장된 사본을 시도한다.
                if (!isSpineShaped(currentTarget)) {
                  onSpineFail(book.id, renderedSpine);
                } else if (privatePhoto && currentTarget.naturalHeight && currentTarget.naturalWidth) {
                  const ratio = currentTarget.naturalWidth / currentTarget.naturalHeight;
                  setPrivateAspects((prev) => prev.get(renderedSpine) === ratio
                    ? prev : new Map(prev).set(renderedSpine, ratio));
                }
              }}
            />
          )
        ) : (
          <TitleSpine
            className={styles.noImage}
            title={book.title}
            w={volumeWidth}
            h={volumeHeight}
            color={
              book.is_public && !isMasked ? book.shelf_spine_color : undefined
            }
            cover={titleCover?.src}
            coverFallback={titleCover?.fallbackSrc}
          />
        )}

        {!isMasked && !isCoverView && book.cover_image && (
          <SpinePreview
            key={book.cover_image}
            book={book}
            height={volumeHeight}
          />
        )}
        {(isMasked || privateOwnerBook) && (
          <PrivateBookLock
            width={volumeWidth}
            height={volumeHeight}
            masked={isMasked}
            className={styles.privateLock}
          />
        )}

        {/* 인생책 왕관 — 표지 가운데 위에 얹는다(HJ, 2026-11-24). 전체 보기의 인생책 칸을 없애고
            책장에서 5점 표지와 구분하는 표시다. 이름은 말풍선의 sr-only "인생책"이 읽어 준다.
            가린 책(is_masked)엔 씌우지 않는다 — 무슨 책인지 가렸는데 인생책인지는 드러나면 안 된다 */}
        {book.is_life_book && isCoverView && !isMasked && (
          <svg
            data-crown
            aria-hidden='true'
            viewBox='0 0 36 26'
            className={styles.crown}
          >
            <path d='M3 9 L10 15 L18 3 L26 15 L33 9 L30 23 H6 Z' />
            <circle cx='3' cy='8' r='2.2' />
            <circle cx='18' cy='2.6' r='2.2' />
            <circle cx='33' cy='8' r='2.2' />
          </svg>
        )}

        {/* 회독 뱃지. 표지는 자리가 있어 "n회독"을 그대로 쓰고,
                  책등(50px)은 숫자만 원형으로 얹는다 */}
        {isReread &&
          (isCoverView ? (
            <ReadCountBadge
              readCount={book.read_count}
              size='sm'
              className={`${styles.readCount} bg-primary text-primary-foreground shadow-sm`}
            />
          ) : (
            <span
              className={`${styles.readCountSpine} bg-primary text-primary-foreground shadow-sm`}
            >
              <span aria-hidden='true'>{book.read_count}</span>
              <span className='sr-only'>{book.read_count}회독</span>
            </span>
          ))}

        {/* 꺼냈을 때(hover·focus) 보이는 제목 말풍선.
                  aria-hidden 이어도 aria-describedby 로는 읽힌다 — 링크 이름(표지 alt)과
                  말풍선 글자가 겹쳐 "제목 제목 · 3점"으로 두 번 읽히지 않게 한다 */}
        <span
          id={tipId}
          role='tooltip'
          aria-hidden='true'
          className={styles.tip}
        >
          {/* 3줄 자르기는 안쪽 칸에서 — 여백(padding)이 있는 칸에서 자르면
                    4번째 줄이 아래 여백으로 비친다. 인생책은 말풍선에 글자를 붙이지 않고(사용자 결정 10/15, 표지엔 왕관 11/24)
                    화면낭독기에만 읽힌다 — 이 말풍선이 링크의 설명(aria-describedby)이다 */}
          <span data-tip-text className={styles.tipText}>
            {isMasked ? privateLabel : book.title}
            {!isMasked &&
              isRated(book.rating) &&
              !book.is_life_book &&
              ` · ${book.rating}점`}
          </span>
          {!isMasked && book.is_life_book && (
            <span className='sr-only'> · 인생책</span>
          )}
        </span>
        {isReading && (
          <span data-bookmark aria-hidden className={styles.bookmark} />
        )}
      </>
    );

    return (
      <li
        key={book.id}
        data-clarity-mask={privateOwnerBook || undefined}
        className={narrowHidden ? styles.narrowHidden : undefined}
        onMouseEnter={placeTip}
        onFocus={placeTip}
      >
        {/* 북엔드는 첫 권과 같은 칸에 — 따로 세우면 줄 끝에 북엔드만 남고 책은 다음 줄로 넘어간다 */}
        {bookend && (
          <span data-bookend className={styles.bookend}>
            <span className={styles.bookendLabel}>{bookend.label}</span>
            <span className={styles.bookendCount}>{bookend.count}권</span>
          </span>
        )}
        {href === null ? (
          // 상세가 없는 책은 초점만 받는 칸에서 말풍선으로 제목을 알린다.
          <span
            aria-label={
              privateOwnerBook ? `${book.title} (${privateLabel})` : undefined
            }
            tabIndex={0}
            className={itemClassName}
            style={bookStyle}
            aria-describedby={tipId}
          >
            {itemBody}
          </span>
        ) : (
          <Link
            // 목록 링크는 미리 불러오지 않는다 (Vercel CPU — 00_docs 남은 작업 참고)
            prefetch={false}
            href={href}
            className={itemClassName}
            style={bookStyle}
            // 지연 로딩 중에도 원본 제목과 공개 상태를 읽을 수 있게 한다.
            aria-label={
              privateOwnerBook
                ? `${book.title} (${isReading ? '읽는 중 · ' : ''}${privateLabel})`
                : isReading
                  ? `${book.title} (읽는 중)`
                  : deferOffscreenImages
                    ? book.title
                    : undefined
            }
            aria-describedby={tipId}
          >
            {itemBody}
          </Link>
        )}
      </li>
    );
  };

  const trailing = trailingSlot ? (
    <li key='trailing-slot' className={styles.slot}>
      {trailingSlot}
    </li>
  ) : null;

  // 많을 때만 가상화 — 끝칸(도서 추가)도 한 칸으로 같이 단에 나눈다
  const shouldVirtualize = shelfItems.length > VIRTUALIZE_MIN_ITEMS;

  // ── 더 보기 ── 가상화하는 큰 책장(300권+)은 이미 보이는 단만 그리므로 나누지 않는다
  const itemWidths = shelfItems.map(
    ({ book, bookend }) =>
      dimensions(book).itemWidth +
      (bookend ? BOOKEND_PX : 0)
  );
  const canPaginate = paginate && !shouldVirtualize;
  // 재기 전: 넓은 화면 어림으로 그리고, 폰 어림을 넘는 책은 CSS(폰에서만 숨김)로 감춘다.
  // 서버는 화면 폭을 모르니 이렇게 해야 폰에서 첫 그림이 길었다 줄어드는 일이 없다.
  const visibleCount = canPaginate
    ? countShelfItemsAfterBatches(itemWidths, shelfWidth, batches, size)
    : shelfItems.length;
  // 재기 전엔 아무도 버튼을 누를 수 없다(hydration 전) → batches 는 늘 0
  const narrowCount =
    canPaginate && !measured
      ? countShelfItemsAfterBatches(itemWidths, NARROW_SHELF_GUESS_PX, 0, size)
      : visibleCount;
  const hiddenCount = shelfItems.length - visibleCount;
  const narrowHiddenCount = shelfItems.length - narrowCount;
  // 다음에 눌렀을 때 실제로 늘어날 권수 — 버튼 글자에 그대로 쓴다
  const nextCount = canPaginate
    ? countShelfItemsAfterBatches(itemWidths, shelfWidth, batches + 1, size) -
      visibleCount
    : 0;
  const narrowNextCount =
    canPaginate && !measured
      ? countShelfItemsAfterBatches(
          itemWidths,
          NARROW_SHELF_GUESS_PX,
          1,
          size
        ) - narrowCount
      : nextCount;
  const visibleItems = shelfItems.slice(0, visibleCount);
  const rows = shouldVirtualize
    ? packShelfRows(
        [...itemWidths, ...(trailing ? [TRAILING_SLOT_PX] : [])],
        shelfWidth,
        size
      )
    : [];

  return (
    <>
      {isOwner && shelfItems.some(({book}) => book.is_public !== true && !book.is_masked) && (
        <PrivateBookRecordingGuard />
      )}
      <div
        ref={shelfRef}
        className={`${styles.shelf} ${compact ? styles.compact : ''} ${physicalSpines ? styles.physicalSpines : ''} ${naturalSpines ? styles.naturalSpines : ''}`}
      >
        {shouldVirtualize ? (
          <Suspense
            fallback={
              <div
                aria-hidden
                style={{
                  height: Math.max(
                    0,
                    rows.length * SHELF_ROW_HEIGHT[size] - SHELF_ROW_GAP[size]
                  ),
                }}
              />
            }
          >
            <VirtualShelfRows
              rows={rows}
              rowHeight={SHELF_ROW_HEIGHT[size]}
              rowGap={SHELF_ROW_GAP[size]}
              rowClassName={styles.books}
              renderItem={(index) =>
                index < shelfItems.length
                  ? renderItem(shelfItems[index])
                  : trailing
              }
            />
          </Suspense>
        ) : (
          <ul
            ref={observeCoverShadows}
            className={styles.books}
            data-align='center'
          >
            {visibleItems.map((item, index) =>
              renderItem(item, index >= narrowCount)
            )}
            {/* 끝칸(도서 추가)은 책장을 다 펼쳤을 때만 — 접힌 책장 끝에 있으면 "여기가 끝"으로 읽힌다 */}
            {hiddenCount === 0 && trailing}
          </ul>
        )}

        {plateLabel && hiddenCount === 0 && (
          <span aria-hidden='true' className={styles.plate}>
            {plateLabel}
          </span>
        )}
      </div>

      {narrowHiddenCount > 0 && (
        // 선반 div 밖에 둔다 — 안에 두면 선반 배경(280px 반복)이 버튼 뒤에 빈 선반을 한 단 더 그린다
        <div
          className={`${styles.more} ${hiddenCount === 0 ? styles.moreNarrowOnly : ''}`}
        >
          <button
            type='button'
            className={`${styles.moreButton} border-line bg-card text-text-strong hover:bg-sunken`}
            onClick={(event) => {
              // detail 0 = 키보드(Enter·Space)로 누름. 마우스·터치로 누르면 초점을 옮기지 않는다 —
              // 옮기면 그 책의 말풍선이 저절로 떠서 오히려 어색하다
              if (event.detail === 0) focusIndexRef.current = visibleCount;
              setBatches((prev) => prev + 1);
            }}
          >
            <Measured
              measured={measured}
              wide={moreLabel(nextCount, hiddenCount)}
              narrow={moreLabel(narrowNextCount, narrowHiddenCount)}
            />
            <ChevronDown aria-hidden='true' className='size-4' />
          </button>
          <span className={`${styles.moreCount} text-text-subtle`}>
            {shelfItems.length}권 중{' '}
            <Measured
              measured={measured}
              wide={visibleCount}
              narrow={narrowCount}
            />
            권
          </span>
        </div>
      )}
    </>
  );
};

/**
 * 더 보기 버튼 글자. 이번에 다 펼쳐지면 "나머지 N권 모두 보기", 아니면 "다음 N권 보기".
 * 왜 둘로 나누나: 마지막 묶음에서도 "다음"이라고 쓰면 또 남은 게 있는 것처럼 읽힌다.
 */
const moreLabel = (next: number, hidden: number) =>
  next >= hidden ? `나머지 ${hidden}권 모두 보기` : `다음 ${next}권 보기`;

/**
 * 실제 폭을 재기 전엔 넓은 화면·폰 값을 둘 다 넣고 CSS 로 하나만 보인다.
 * 서버는 화면 폭을 모르기 때문 — 재고 나면 정확한 값 하나만 남는다.
 */
const Measured = ({
  measured,
  wide,
  narrow,
}: {
  measured: boolean;
  wide: ReactNode;
  narrow: ReactNode;
}) =>
  measured ? (
    <>{wide}</>
  ) : (
    <>
      <span className={styles.wideOnly}>{wide}</span>
      <span className={styles.narrowOnly}>{narrow}</span>
    </>
  );
