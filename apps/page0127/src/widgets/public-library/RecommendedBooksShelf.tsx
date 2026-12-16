'use client';

import Link from 'next/link';

import { Button, CoverImage } from '@repo/ui';
import { toast } from 'sonner';

import { buildYes24CoverUrl } from '@/shared/api/book-provider/yes24Image';

import { FallbackBookCover } from '@/entities/book/ui/FallbackBookCover';

import { recommendedBooks } from './model/recommendedBooks';

const coverLinkClassName =
  'group block rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring';
const titleClassName =
  'mt-2 text-sm leading-snug wrap-anywhere break-keep text-text-strong';

const ShelfCover = ({
  title,
  yes24ItemId,
}: {
  title: string;
  yes24ItemId: string;
}) => (
  <div
    className='relative flex h-36 items-center justify-center sm:h-40'
    aria-hidden
  >
    <CoverImage
      src={buildYes24CoverUrl(yes24ItemId)}
      alt=''
      fill
      small
      sizes='120px'
      className='object-contain drop-shadow-sm'
      fallback={
        <div className='aspect-[20/29] h-full max-w-full'>
          <FallbackBookCover title={title} />
        </div>
      }
    />
  </div>
);

export const RecommendedBooksShelf = ({ sharePath }: { sharePath: string }) => {
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(
        new URL(sharePath, window.location.origin).href
      );
      toast.success('주소를 복사했어요.');
    } catch {
      toast.error('주소를 복사하지 못했어요.');
    }
  };

  return (
    <section aria-label='추천받은 인생책'>
      <div className='mb-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1'>
        <p className='text-sm text-text-body'>
          누군가의 인생책을 빌려 읽습니다
        </p>
        <Button type='button' variant='ghost' size='sm' onClick={copyLink}>
          주소 복사
        </Button>
      </div>

      <ul className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5'>
        {recommendedBooks.map(({ title, editions = [] }) => {
          const [edition] = editions;
          return (
            <li
              className='min-w-0 rounded-xl border border-line-soft bg-card p-3'
              key={title}
            >
              {editions.length > 1 ? (
                <>
                  <div className='flex gap-1'>
                    {editions.map(({ catalogId, yes24ItemId, label }) => (
                      <Link
                        key={catalogId}
                        href={`/books/info/${catalogId}`}
                        prefetch={false}
                        aria-label={`${title} · ${label}`}
                        className={`${coverLinkClassName} min-w-0 flex-1`}
                      >
                        <ShelfCover title={title} yes24ItemId={yes24ItemId} />
                        <span className='block text-center text-xs text-text-body group-hover:underline'>
                          {label}
                        </span>
                      </Link>
                    ))}
                  </div>
                  <p className={titleClassName}>{title}</p>
                </>
              ) : edition ? (
                <Link
                  href={`/books/info/${edition.catalogId}`}
                  prefetch={false}
                  className={coverLinkClassName}
                >
                  <ShelfCover title={title} yes24ItemId={edition.yes24ItemId} />
                  <p className={`${titleClassName} group-hover:underline`}>
                    {title}
                  </p>
                </Link>
              ) : (
                <div className='flex min-h-36 items-center justify-center text-center sm:min-h-40'>
                  <p className={titleClassName}>{title}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
