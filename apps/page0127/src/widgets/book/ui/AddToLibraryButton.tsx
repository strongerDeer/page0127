'use client';

import { useRouter } from 'next/navigation';

import { Button } from '@repo/ui';
import { useMutation } from '@tanstack/react-query';
import { Bookmark, Check, PenLine } from 'lucide-react';
import { toast } from 'sonner';

import { isDemoReadOnlyError } from '@/shared/api/demoReadOnly';
import { getApiErrorMessage } from '@/shared/api/getApiErrorMessage';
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
  Partial<Pick<Book, 'description'>>;

type AddToLibraryButtonProps = {
  book: LibraryActionBook;
  isInLibrary: boolean;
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

export const useWishlistMutation = (
  book: LibraryActionBook,
  onChanged?: (isWishlisted: boolean) => void
) => {
  const router = useRouter();
  return useMutation({
    mutationFn: async (action: 'add' | 'remove') => {
      const { bookApi } = await import('@/entities/book/api/bookApi');
      if (action === 'remove') {
        await bookApi.removeFromWishlist(book.isbn);
        return false;
      }

      const created = await bookApi.createBook({
        isbn: book.isbn,
        provider_item_id: book.provider_item_id,
        source: book.source,
        title: book.title,
        author: book.author ?? undefined,
        publisher: book.publisher ?? undefined,
        cover_image: book.cover_image ?? undefined,
        spine_image: book.spine_image ?? undefined,
        description: book.description ?? undefined,
        pub_date: book.pub_date ?? undefined,
        category: book.category ?? undefined,
        status: 'want_to_read',
      });
      // 전체 도서에 책등이 비어 있으면 그대로 복사돼 들어온다 — 담은 뒤 YES24 에서 확인해 채운다
      void import('@/entities/book/api/fillMissingSpine')
        .then(({ fillMissingSpine }) => fillMissingSpine(created))
        .catch(() => console.warn('담은 책의 책등 보완을 미뤘습니다.'));
      return true;
    },
    onSuccess: (isWishlisted) => {
      toast.success(
        isWishlisted ? '읽고 싶어요에 담았어요.' : '읽고 싶어요에서 뺐어요.'
      );
      if (onChanged) onChanged(isWishlisted);
      else router.refresh();
    },
    onError: (error, action) => {
      // 체험 계정이면 인터셉터가 이미 안내했다 — 실패 문구를 겹치지 않는다
      if (isDemoReadOnlyError(error)) return;
      toast.error(
        action === 'remove'
          ? getApiErrorMessage(error, '읽고 싶어요에서 빼지 못했어요.')
          : '책 담기 중 오류가 발생했어요.'
      );
    },
  });
};

/**
 * 책 정보 화면의 담기 버튼 두 개.
 *
 * 예전엔 "내 서재에 담기" 하나가 말없이 읽고 싶어요로 담았다. 상단 "도서 추가"와 모양이
 * 같아서 읽은 책을 기록하려던 사람이 엉뚱한 상태로 담았다(2026-11-09 HJ).
 * 이 화면에 오는 의도는 둘이라 버튼도 둘로 나눈다.
 * - 읽은 책 기록하기(주 버튼): 별점·완독일을 적는 등록 폼으로 간다 — 서비스의 핵심 기록
 * - 읽고 싶어요(보조 버튼): 지금처럼 그 자리에서 바로 담는다
 */
export const AddToLibraryButton = (props: AddToLibraryButtonProps) =>
  props.isLoggedIn === false ? (
    <GuestActions {...props} />
  ) : (
    <MemberActions {...props} />
  );

const GuestActions = (props: AddToLibraryButtonProps) => {
  const onWish = useGuestWish(props.book);
  return <Actions {...props} onWish={onWish} isPending={false} />;
};

const MemberActions = (props: AddToLibraryButtonProps) => {
  const { book, onAdded, isInLibrary, className } = props;
  const { mutate, isPending } = useWishlistMutation(book, onAdded);
  if (isInLibrary) {
    return (
      <Button
        variant='outline'
        className={`h-10 gap-2 ${className ?? ''}`}
        disabled
      >
        <Check
          size={16}
          aria-hidden
          className='@max-[16rem]/book-details:hidden'
        />
        서재에 있음
      </Button>
    );
  }

  return (
    <Actions {...props} onWish={() => mutate('add')} isPending={isPending} />
  );
};
const Actions = ({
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
