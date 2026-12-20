import Link from 'next/link';

import { CoverImage, parseYes24CoverItemId } from '@repo/ui';

import { toCoverSource } from '@/entities/book';
import { titleSpineStyle } from '@/entities/book/model/spinePresentation';
import { shelfSpineWidthPx } from '@/entities/book/model/spineWidth';
import { FallbackBookCover } from '@/entities/book/ui/FallbackBookCover';
import { VerticalBookTitle } from '@/entities/book/ui/VerticalBookTitle';

import { bookInfoHref } from '../model/bookInfoHref';
import { LIST_COVER_SIZES } from '../model/listCover';
import { BookCoverPreview, BookSpineImage } from './BookCoverPreview';
import { CatalogCover } from './CatalogCover';
import { DeferredCover } from './DeferredCover';

import type { Book, GlobalBook } from '@/entities/book';
import type { ReactNode } from 'react';

import styles from './BookListItem.module.css';
import bindingStyles from '@/entities/book/ui/VerticalBookTitle.module.css';

/**
 * 정보 밀도 (00_docs/07 §9 — 서피스별 정보 밀도 분리)
 * - 'default': 표지를 hover하면 책등이 돌아나오며 소개·출판사·카테고리 팝오버가 뜬다.
 *   전체 도서·서재처럼 **비교·탐색**을 파는 면에서 쓴다.
 * - 'compact': 그 미리보기를 그리지 않는다. 랜딩·랭킹처럼 **발견**을 파는 면.
 *   교보 홈 카드가 소개·저자·가격을 감추는 것과 같은 이유 — 발견 면은 감춘다.
 *   표지 flip 자체는 유지한다(우리만의 spineflip 자산, §2-2).
 */
/** 서재 책장 높이(240px) 대비 이 표지 슬롯 최대 높이(190px) */
const SPINE_SLOT_SCALE = 190 / 240;

type BookItemVariant = 'default' | 'compact';

type BookItemProps = {
  book: GlobalBook | Book;
  rank?: number;
  isReadProp?: boolean;
  /** 지금 읽는 중 — 책장(책등 뷰)과 같은 책갈피 리본을 표지에 단다 */
  isReadingProp?: boolean;
  bookmark?: ReactNode;
  variant?: BookItemVariant;
  /**
   * 첫 화면에 보이는 표지만 true — lazy 를 풀고 높은 우선순위로 받는다.
   * 전체 도서 모바일 LCP 가 이 표지였다(2026-11-16 CI 실측 6~7초, 대부분 표지 내려받기 대기).
   * 목록 전체에 주면 책 20권이 서로 대역폭을 다퉈 오히려 늦어진다.
   */
  priority?: boolean;
  /** 전체 도서 격자에서만 화면 크기와 순서에 따라 첫 표지를 고른다. */
  catalogIndex?: number;
};

type BookListItemCoverProps = {
  /** 표지·제목을 눌렀을 때 갈 곳 — bookInfoHref() */
  href: string;
  title: string;
  author: string | null;
  cover: string | null;
  /** cover 를 불러오지 못했을 때 쓸 주소 (Storage 사본) */
  coverFallback?: string | null;
  spine: string | null;
  /** 책등 이미지가 없을 때 글자 책등 폭을 정하는 실물 두께 */
  thicknessMm?: number | null;
  spineColor?: string;
  description: string | null;
  publisher: string | null;
  category: string | null;
  isRead: boolean;
  isReading?: boolean;
  rank?: number;
  variant?: BookItemVariant;
  priority?: boolean;
  catalogIndex?: number;
};

type BookListItemContentProps = {
  href: string;
  title: string;
  author: string | null;
  bookmark?: ReactNode;
};

const BookListItemCover = ({
  href,
  title,
  author,
  cover,
  coverFallback,
  spine,
  thicknessMm,
  spineColor,
  description,
  publisher,
  category,
  isRead,
  isReading = false,
  rank,
  variant = 'default',
  priority = false,
  catalogIndex,
}: BookListItemCoverProps) => {
  const fallback = (
    <div className={styles.fallback}>
      <FallbackBookCover title={title} author={author} />
    </div>
  );
  const itemId = catalogIndex != null && parseYes24CoverItemId(cover);
  const coverImage =
    itemId && catalogIndex != null ? (
      <CatalogCover
        itemId={itemId}
        index={catalogIndex}
        title={title}
        fallbackSrc={coverFallback}
        fallback={fallback}
      />
    ) : (
      <CoverImage
        src={cover}
        fallbackSrc={coverFallback}
        alt={title}
        width={400}
        height={400}
        sizes={LIST_COVER_SIZES}
        priority={priority || (catalogIndex != null && catalogIndex < 4)}
        fallback={fallback}
      />
    );

  const inner = (
    <div className={styles.perspective}>
      <div className={styles.cover}>
        <div className={styles.bookImg}>
          {/* 책등 — 평소엔 옆으로 90도 누워 있다가 hover 때 앞으로 돈다.
              사진은 표지에 포인터·포커스가 닿은 뒤에야 BookSpineImage 가 그린다
              (누워 있는 동안 크롬이 lazy 이미지를 다 받던 문제, 2026-11-23 — BookCoverPreview 참고). */}
          <div data-spine-face='' className={styles.flipCover}>
            {spine ? (
              <BookSpineImage src={spine} />
            ) : (
              // 책등 이미지가 없는 책은 서재 책장과 같은 색과 세로 조판을 쓴다.
              // 폭은 책장(높이 240px)의 글자 책등 폭을 이 슬롯 높이(최대 190px)에 맞춰 줄인다.
              <div
                className={`${styles.spineFallback} ${bindingStyles.binding}`}
                style={{
                  ...titleSpineStyle(spineColor),
                  width: `${Math.round(shelfSpineWidthPx(thicknessMm) * SPINE_SLOT_SCALE)}px`,
                }}
              >
                <p>
                  <VerticalBookTitle title={title} />
                </p>
              </div>
            )}
          </div>

          {/* 앞 표지 — 이미지가 없으면 제목·저자를 조판해 표지를 생성한다
              (기존에는 존재하지 않는 /images/placeholder-cover.png 를 가리켜 깨졌다) */}
          {catalogIndex != null &&
          catalogIndex >= (itemId ? 12 : 4) &&
          cover ? (
            <DeferredCover>{coverImage}</DeferredCover>
          ) : (
            coverImage
          )}

          {/* 읽음 뱃지 */}
          {isRead && (
            <div className={styles.read}>
              <span className='sr-only'>읽음</span>
            </div>
          )}

          {/* 읽는 중 책갈피 — 완독(접힘)과 같은 오른쪽 위 자리. 둘 다면 완독이 이긴다
              (다시 읽는 중인 책은 이미 완독 표시가 있다) */}
          {isReading && !isRead && (
            <div data-bookmark className={styles.bookmark}>
              <span className='sr-only'>읽는 중</span>
            </div>
          )}

          {/* 순위 뱃지 (3위 이내) */}
          {rank && rank <= 3 && (
            <div className='absolute -left-2 -top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-text-strong text-xs font-bold text-white'>
              {rank}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <BookCoverPreview
      href={href}
      title={title}
      description={description}
      publisher={publisher}
      category={category}
      enabled={variant !== 'compact'}
    >
      {inner}
    </BookCoverPreview>
  );
};

const BookListItemContent = ({
  href,
  title,
  author,
  bookmark,
}: BookListItemContentProps) => (
  <div className={styles.content}>
    <h2 className={styles.title}>
      <Link
        // 목록 링크는 미리 불러오지 않는다 (Vercel CPU — 00_docs 남은 작업 참고)
        prefetch={false}
        href={href}
        className={styles.titleLink}
      >
        {title}
      </Link>
    </h2>
    <p className={styles.author}>{author}</p>
    {bookmark && <div className={styles.wishlistAction}>{bookmark}</div>}
  </div>
);

export const BookListItem = ({
  book,
  rank,
  isReadProp,
  isReadingProp,
  bookmark,
  variant = 'default',
  priority = false,
  catalogIndex,
}: BookItemProps) => {
  const isRead =
    isReadProp ?? ('status' in book && book.status === 'completed');
  const isReading =
    isReadingProp ?? ('status' in book && book.status === 'reading');
  const cover = toCoverSource(book);
  const href = bookInfoHref(book);

  return (
    <article className={styles.article}>
      <BookListItem.Cover
        href={href}
        title={book.title}
        author={book.author}
        cover={cover.src}
        coverFallback={cover.fallbackSrc}
        spine={book.spine_image}
        spineColor={
          'shelf_spine_color' in book && book.is_public && !book.is_masked
            ? book.shelf_spine_color
            : undefined
        }
        // 전체 도서(GlobalBook)는 두께를 모른다 → 기본 폭
        thicknessMm={'thickness_mm' in book ? book.thickness_mm : null}
        description={book.description}
        publisher={book.publisher}
        category={book.category}
        isRead={isRead}
        isReading={isReading}
        rank={rank}
        variant={variant}
        priority={priority}
        catalogIndex={catalogIndex}
      />
      <BookListItem.Content
        href={href}
        title={book.title}
        author={book.author}
        bookmark={bookmark}
      />
    </article>
  );
};

BookListItem.Cover = BookListItemCover;
BookListItem.Content = BookListItemContent;
