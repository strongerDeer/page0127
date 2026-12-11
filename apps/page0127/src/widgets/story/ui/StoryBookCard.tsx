import Link from 'next/link';

import { BookCover } from '@repo/ui';
import { Star } from 'lucide-react';

import { objectParticle } from '@/shared/lib/hangul';

import { RATING_MAX, toCoverSource } from '@/entities/book';
import { Yes24AddonLink } from '@/entities/book/ui/Yes24AddonLink';

import { isRoomTrialIsbn, roomTrialPath } from '@/features/growing-library/model/roomTrialPath';

import type { getStoryBook } from '../api/getStoryBook';

type StoryBookCardProps = {
  bookId: string;
  bookTitle: string;
  author: string;
  /** HJ 별점. 0 이면 그리지 않는다 */
  rating: number;
  book: Awaited<ReturnType<typeof getStoryBook>>;
  /** 페이지 위(표지 포함)와 끝(짧은 안내) 두 곳에 쓴다 */
  variant?: 'top' | 'end';
  purchaseLink?: string | null;
};

/**
 * 이야기 ↔ 책 정보 페이지를 잇는 카드 (서버 컴포넌트).
 *
 * 정적 글에서는 로그인 상태에 의존하지 않는 서재 미리보기로도 연결한다.
 */
export const StoryBookCard = ({
  bookId,
  bookTitle,
  author,
  rating,
  book,
  variant = 'top',
  purchaseLink,
}: StoryBookCardProps) => {
  const href = `/books/info/${bookId}`;

  if (variant === 'end') {
    // 받침 따라 을/를. 제목이 영문·숫자로 끝나 고를 수 없으면 "이 책을"로 (HJ 2026-11-30 A안)
    const particle = objectParticle(bookTitle);
    return (
      <aside className='rounded-2xl border border-line bg-muted p-5'>
        <p className='font-semibold text-text-strong'>
          이 책, 내 서재에도 있나요?
        </p>
        <p className='mt-1 text-sm text-text-subtle'>
          {particle ? `『${bookTitle}』${particle}` : '이 책을'} 읽은 리더들과
          별점을 책 정보 페이지에서 볼 수 있어요.
        </p>
        <div className='mt-4 flex flex-wrap items-center gap-2'>
          <Link
            href={href}
            className='inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90'
          >
            책 정보 보고 서재에 담기
          </Link>
          {purchaseLink && (
            <Yes24AddonLink href={purchaseLink} location='blog_yes24_addon' />
          )}
        </div>
      </aside>
    );
  }

  return (
    <div className='grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-muted p-4 sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-x-5 sm:gap-y-2'>
      <BookCover
        {...(book ? toCoverSource(book) : { src: null, fallbackSrc: null })}
        title={bookTitle}
        author={author}
        size='full'
        sizes='96px'
        className='sm:row-span-2'
        alt={`${bookTitle} 표지`}
      />
      <div className='flex min-w-0 flex-col gap-1 sm:self-end'>
        <p className='text-lg font-semibold text-text-strong'>{bookTitle}</p>
        <p className='text-sm text-text-subtle'>
          {author}
          {book?.publisher && ` · ${book.publisher}`}
        </p>
        {rating > 0 && (
          <p className='flex items-center gap-0.5'>
            <span className='sr-only'>{`HJ 별점 ${rating}점 / ${RATING_MAX}점`}</span>
            {Array.from({ length: RATING_MAX }, (_, i) => (
              <Star
                key={i}
                aria-hidden='true'
                className={`size-4 ${i < rating ? 'fill-chart-4 text-chart-4' : 'text-line'}`}
              />
            ))}
          </p>
        )}
      </div>
      <div className='col-span-2 flex flex-wrap items-center gap-x-2 gap-y-3 sm:col-span-1 sm:self-start'>
        <Link
          href={href}
          className='inline-flex h-10 items-center rounded-lg border border-line bg-background px-3.5 text-sm font-medium text-text-strong transition-colors hover:bg-muted'
        >
          책 정보 보기
        </Link>
        {isRoomTrialIsbn(book?.isbn) && (
          <Link
            href={roomTrialPath({ book: book.isbn, from: 'story' })}
            className='inline-flex min-h-10 items-center rounded-lg border border-line bg-background px-3.5 text-sm font-medium text-primary hover:bg-primary/5'
          >
            이 책을 내 서재에 꽂아보기
          </Link>
        )}
        {purchaseLink && (
          <Yes24AddonLink href={purchaseLink} location='blog_yes24_addon' />
        )}
      </div>
    </div>
  );
};
