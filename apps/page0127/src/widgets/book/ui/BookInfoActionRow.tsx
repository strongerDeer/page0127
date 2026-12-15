import { toYes24PurchaseHref } from '@/entities/book/model/bookSource';
import { Yes24AddonLink } from '@/entities/book/ui/Yes24AddonLink';

import { BookInfoActions } from './BookInfoPersonal';

import type { LibraryActionBook } from './AddToLibraryButton';
import type { ReactNode } from 'react';

export const BookInfoActionRow = ({
  book,
  catalogId = book.id,
  recordAction,
  showPurchase = true,
  membershipOnly,
}: {
  book: LibraryActionBook;
  /** 다른 사람의 서재에서는 book.id가 개인 기록 ID다. */
  catalogId?: string | null;
  recordAction?: ReactNode;
  showPurchase?: boolean;
  membershipOnly?: boolean;
}) => {
  const actionBook: LibraryActionBook = {
    id: catalogId ?? undefined,
    isbn: book.isbn,
    source: book.source,
    provider_item_id: book.provider_item_id,
    title: book.title,
    author: book.author,
    publisher: book.publisher,
    cover_image: book.cover_image,
    spine_image: book.spine_image,
    description: book.description,
    pub_date: book.pub_date,
    category: book.category,
  };

  return (
    <div
      role='group'
      aria-label='책 저장과 구매'
      className='flex flex-wrap items-center gap-x-2 gap-y-3'
    >
      <BookInfoActions
        book={actionBook}
        recordAction={recordAction}
        membershipOnly={membershipOnly}
      />
      {showPurchase && (
        <Yes24AddonLink
          href={toYes24PurchaseHref({
            source: book.source,
            isbn: book.isbn,
            providerItemId: book.provider_item_id,
            title: book.title,
          })}
          location='book_info_yes24_addon'
        />
      )}
    </div>
  );
};
