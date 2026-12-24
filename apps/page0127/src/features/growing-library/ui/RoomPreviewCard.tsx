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
 * 서재 맨 위 자라는 서재 입구. 카드 전체가 링크(누를 곳을 찾지 않게).
 * - 폰: 왼쪽 작은 인물 그림 + 글자 카드
 * - PC(md~): 방 그림을 가로로 깐 넓은 배너, 글자는 왼쪽 위에 얹는다(HJ 12/24 B안)
 * 그림은 미리 줄인 로컬 WebP라 unoptimized. 장식이라 alt="" — 같은 내용을 제목 글자가 말한다.
 */
export const RoomPreviewCard = ({ href, isOwner, ownerName, bookCount, style }: Props) => {
  const { title, detail } = roomPreviewCopy({ isOwner, ownerName, bookCount });
  const image = roomPreviewImage(style);
  return (
    <Link
      href={href}
      prefetch={false}
      className='group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-line bg-card pr-4 transition hover:border-primary/50 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:h-56 md:items-end md:border-0 md:p-7'
    >
      {/* 폰: 작은 그림 */}
      <span className='relative h-24 w-28 shrink-0 overflow-hidden md:hidden'>
        <Image src={image.thumb} alt='' fill unoptimized className='object-cover object-center' />
      </span>
      {/* PC: 넓은 방 배너 — 머리가 가운데 오도록(HJ 12/24) */}
      <span className='absolute inset-0 hidden md:block'>
        <Image
          src={image.wide}
          alt=''
          fill
          unoptimized
          className='object-cover object-[50%_42%] transition duration-500 group-hover:scale-[1.02]'
        />
        {/* 글자 대비용 왼쪽 그늘 */}
        <span className='absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent' />
      </span>
      <span className='relative min-w-0 flex-1 break-keep py-3 md:py-0'>
        <span className='block font-semibold text-text-strong md:text-xl md:text-white'>{title}</span>
        <span className='mt-0.5 block text-sm text-text-subtle md:mt-1 md:text-white/85'>{detail}</span>
      </span>
      <span className='relative flex shrink-0 items-center gap-0.5 text-sm font-medium text-primary md:rounded-full md:bg-white md:px-4 md:py-2 md:text-primary'>
        <span className='hidden md:inline'>들어가기</span>
        <ChevronRight aria-hidden className='size-4' />
      </span>
    </Link>
  );
};
