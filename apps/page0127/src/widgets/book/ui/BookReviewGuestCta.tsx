'use client';

import Link from 'next/link';

import { Button } from '@repo/ui';
import { PenLine } from 'lucide-react';

import { useCurrentUserContext } from '@/entities/user';

import { toRecordBookPath } from './AddToLibraryButton';

import type { GlobalBook } from '@/entities/book';

/**
 * "읽은 사람의 한 줄" 아래 작은 안내 — 비로그인 방문자만.
 * 기록 폼으로 보내고, 로그인이 필요하면 미들웨어가 로그인 뒤 같은 폼으로 돌려보낸다.
 * 로그인 확인 중(undefined)엔 그리지 않는다 — 로그인 사용자에게 번쩍 보였다 사라지지 않게.
 */
export const BookReviewGuestCta = ({ book }: { book: GlobalBook }) => {
  const { currentUser } = useCurrentUserContext();
  if (currentUser !== null) return null;

  return (
    <div className='flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-4 py-3'>
      <p className='text-sm text-text-body'>이 책, 나도 한 줄 남겨 볼까요?</p>
      <Button asChild size='sm' variant='outline' className='gap-1.5'>
        <Link href={toRecordBookPath(book)}>
          <PenLine size={14} aria-hidden />
          나도 한 줄 남기기
        </Link>
      </Button>
    </div>
  );
};
