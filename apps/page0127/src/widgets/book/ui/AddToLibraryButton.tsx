'use client';
import { useRouter } from 'next/navigation';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { isDemoReadOnlyError } from '@/shared/api/demoReadOnly';
import { getApiErrorMessage } from '@/shared/api/getApiErrorMessage';

import { Actions, GuestActions } from './GuestActions';

import type {
  AddToLibraryButtonProps,
  LibraryActionBook,
} from './GuestActions';
export type { LibraryActionBook } from './GuestActions';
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

const MemberActions = (props: AddToLibraryButtonProps) => {
  const { book, onAdded } = props;
  const { mutate, isPending } = useWishlistMutation(book, onAdded);

  return (
    <Actions {...props} onWish={() => mutate('add')} isPending={isPending} />
  );
};
