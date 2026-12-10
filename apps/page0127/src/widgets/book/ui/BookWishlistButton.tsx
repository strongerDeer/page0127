'use client';

import { useState, useTransition } from 'react';

import { useRouter } from 'next/navigation';

import { Button } from '@repo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Bookmark, Check } from 'lucide-react';

import { bookInfoMeKey } from '../model/bookInfoMe';
import { useGuestWish, useWishlistMutation } from './AddToLibraryButton';

import type { LibraryActionBook } from './AddToLibraryButton';

type BookWishlistButtonProps = {
  book: LibraryActionBook;
  viewerId: string | null;
  isWishlisted: boolean;
  isRecorded: boolean;
  isUnavailable: boolean;
};

export const BookWishlistButton = ({
  book,
  viewerId,
  isWishlisted,
  isRecorded,
  isUnavailable,
}: BookWishlistButtonProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const guestWish = useGuestWish(book);
  const [saved, setSaved] = useState(isWishlisted);
  const [isRefreshing, startRefresh] = useTransition();
  const { mutate, isPending } = useWishlistMutation(book, (isSaved) => {
    setSaved(isSaved);
    void queryClient.invalidateQueries({
      queryKey: bookInfoMeKey(book.isbn, viewerId),
    });
    startRefresh(() => router.refresh());
  });

  const isRecordedOnly = isRecorded && !saved;
  const label = isUnavailable
    ? '서재 상태를 확인하지 못했어요'
    : isRecordedOnly
      ? '이미 서재에 있음'
      : '읽고 싶어요';

  return (
    <Button
      type='button'
      variant='ghost'
      size='icon-md'
      className='relative z-30 h-8 w-8 rounded-full border border-line bg-card'
      onClick={viewerId ? () => mutate(saved ? 'remove' : 'add') : guestWish}
      disabled={isPending || isRefreshing || isRecordedOnly || isUnavailable}
      aria-label={`${book.title}, ${label}`}
      aria-pressed={isRecordedOnly || isUnavailable ? undefined : saved}
      title={saved ? '읽고 싶어요에서 빼기' : label}
    >
      {isRecordedOnly ? (
        <Check aria-hidden className='size-5 text-text-subtle' />
      ) : (
        <Bookmark
          aria-hidden
          className={
            saved
              ? 'size-5 fill-primary text-primary'
              : 'size-5 text-text-subtle'
          }
        />
      )}
    </Button>
  );
};
