'use client';

import { useRouter } from 'next/navigation';

import { Button } from '@repo/ui';
import { Bookmark, PenLine } from 'lucide-react';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { addPendingBook } from '@/features/shelf-preview/model/addPendingBook';
import { toPendingLoginPath } from '@/features/shelf-preview/model/loginTransfer';
import {
  readPendingShelf,
  writePendingShelf,
} from '@/features/shelf-preview/model/pendingShelf';

import { toRecordBookPath } from '../model/recordBookPath';

import type { Book, GlobalBook } from '@/entities/book';
import type { PendingBook } from '@/features/shelf-preview/model/types';
import type { ReactNode } from 'react';

export type LibraryActionBook = Pick<
  GlobalBook,
  | 'isbn'
  | 'provider_item_id'
  | 'source'
  | 'title'
  | 'author'
  | 'publisher'
  | 'cover_image'
  | 'spine_image'
  | 'pub_date'
  | 'category'
> &
  Partial<Pick<Book, 'description'>> &
  Partial<Pick<GlobalBook, 'id'>>;

export type AddToLibraryButtonProps = {
  book: LibraryActionBook;
  recordAction?: ReactNode;
  /** 비로그인 방문자에게는 담기 대신 로그인을 유도한다 (책 정보 페이지는 공개다) */
  isLoggedIn?: boolean;
  /**
   * 담은 뒤 할 일. 없으면 router.refresh() 로 서버 화면을 다시 그린다.
   * 책 정보 페이지는 CDN 캐시라 refresh 해도 담기 상태가 안 바뀐다 → 내 상태 쿼리를 다시 읽게 넘긴다
   */
  onAdded?: () => void;
  className?: string;
};

/**
 * 비로그인 방문자의 "담기" — API를 호출하면 401로 실패한다. 맛보기 책장에 넣고 로그인으로 보낸다.
 * 가입하면 PendingShelfClaimer 가 이 책을 '읽고 싶어요'로 서재에 옮긴다(새 저장 로직 없음).
 * 상단 "읽고 싶어요" 버튼과 책 정보 미리보기 카드(BookInfoRecordPreview)가 같이 쓴다.
 */
export const useGuestWish = (book: LibraryActionBook) => {
  const router = useRouter();

  return () => {
    const selected: PendingBook = {
      isbn: book.isbn,
      provider_item_id: book.provider_item_id,
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      cover_image: book.cover_image,
      spine_image: book.spine_image,
      pub_date: book.pub_date,
      category: book.category,
      source: book.source,
      status: 'want_to_read',
    };
    const pending = addPendingBook(readPendingShelf(), selected);
    writePendingShelf(pending);
    router.push(toPendingLoginPath(pending, window.location.pathname));
  };
};

export const GuestActions = (props: AddToLibraryButtonProps) => {
  const onWish = useGuestWish(props.book);
  return <Actions {...props} onWish={onWish} isPending={false} />;
};

export const Actions = ({
  book,
  recordAction,
  className,
  onWish,
  isPending,
}: Pick<AddToLibraryButtonProps, 'book' | 'recordAction' | 'className'> & {
  onWish: () => void;
  isPending: boolean;
}) => {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className ?? ''}`}>
      <Button
        variant='outline'
        className='h-10 gap-2'
        onClick={onWish}
        disabled={isPending}
      >
        <Bookmark size={16} aria-hidden />
        {isPending ? '담는 중...' : '읽고 싶어요'}
      </Button>
      {recordAction ?? (
        <Button asChild className='h-10 gap-2'>
          <IntentPrefetchLink href={toRecordBookPath(book)}>
            <PenLine size={16} aria-hidden />
            읽은 책 기록하기
          </IntentPrefetchLink>
        </Button>
      )}
    </div>
  );
};
