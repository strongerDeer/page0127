import Image from 'next/image';
import Link from 'next/link';

import { ChevronRight } from 'lucide-react';

import { roomPreviewCopy, roomPreviewImage } from '../model/roomPreviewCard';

import type { RoomStyle } from '../model/roomStyle';

type Props = {
  href: string;
  isOwner: boolean;
  ownerName: string;
  bookCount: number;
  style?: RoomStyle;
};

/**
 * 서재 맨 위 자라는 서재 입구 카드. 카드 전체가 링크(누를 곳을 찾지 않게).
 * 그림은 장식이라 alt="" — 같은 내용을 제목 글자가 말한다.
 */
export const RoomPreviewCard = ({ href, isOwner, ownerName, bookCount, style }: Props) => {
  const { title, detail } = roomPreviewCopy({ isOwner, ownerName, bookCount });
  return (
    <Link
      href={href}
      prefetch={false}
      className='group flex items-center gap-4 overflow-hidden rounded-2xl border border-line bg-card pr-4 transition hover:border-primary/50 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
    >
      <span className='relative h-24 w-28 shrink-0 overflow-hidden sm:h-28 sm:w-36'>
        <Image
          src={roomPreviewImage(style)}
          alt=''
          fill
          sizes='(min-width: 640px) 144px, 112px'
          className='object-cover object-top transition duration-300 group-hover:scale-105'
        />
      </span>
      <span className='min-w-0 flex-1 break-keep py-3'>
        <span className='block font-semibold text-text-strong'>{title}</span>
        <span className='mt-0.5 block text-sm text-text-subtle'>{detail}</span>
      </span>
      <span className='flex shrink-0 items-center gap-0.5 text-sm font-medium text-primary'>
        <span className='hidden sm:inline'>들어가기</span>
        <ChevronRight aria-hidden className='size-4' />
      </span>
    </Link>
  );
};
