import { CoverImage } from '@repo/ui';

import type { ShelfBook } from '../model/shelfLayout';

export const RoomBookCover = ({ book }: { book: ShelfBook }) => (
  <span className='flex h-[74px] w-[52px] shrink-0 items-center justify-center'>
    <CoverImage
      src={book.detail?.cover}
      fallbackSrc={book.detail?.coverFallback}
      alt=''
      width={52}
      height={74}
      small
      className='h-auto max-h-full w-auto max-w-full rounded-sm object-contain outline-1 -outline-offset-1 outline-line'
      fallback={
        <span
          aria-hidden='true'
          className='grid size-full place-items-center rounded-sm border-l-4 border-l-black/15 px-1 text-center text-[9px] leading-tight text-[#172036]'
          style={{ backgroundColor: book.color }}
        >
          <span className='line-clamp-4 wrap-anywhere'>{book.title}</span>
        </span>
      }
    />
  </span>
);
