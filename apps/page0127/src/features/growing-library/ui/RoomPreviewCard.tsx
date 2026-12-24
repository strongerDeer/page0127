import Image from 'next/image';
import Link from 'next/link';

import { ChevronRight } from 'lucide-react';

import { ShareButton } from '@/features/share/ui/ShareButton';

import {
  isRoomPreviewStarter,
  roomPreviewAction,
  roomPreviewCopy,
  roomPreviewImage,
} from '../model/roomPreviewCard';

import type { RoomSnapshotUrls } from '../model/roomSnapshot';
import type { RoomStyle } from '../model/roomStyle';

type Props = {
  href: string;
  isOwner: boolean;
  ownerName: string;
  bookCount: number;
  style?: RoomStyle;
  /** 저장해 둔 내 방 사진. 없거나 책장이 비면 대표 그림 + (주인에게) 시작하기 */
  snapshot?: RoomSnapshotUrls | null;
  /** 아바타를 고른 적 있는가 — 없으면 주인에게 시작하기 */
  started?: boolean;
  /** 주인에게만: 남에게 보여 줄 공개 방 주소(/아이디/room) — 카드에서 바로 공유·복사(HJ 12/24) */
  sharePath?: string;
};

/**
 * 서재 맨 위 자라는 서재 입구. 카드 전체가 링크(누를 곳을 찾지 않게).
 * - 폰: 왼쪽 작은 인물 그림 + 글자 카드
 * - PC(md~): 방 그림을 가로로 깐 넓은 배너, 글자는 왼쪽 위에 얹는다(HJ 12/24 B안)
 * 그림은 주인 방 사진(Storage, 미리 줄여 올림) 또는 로컬 대표 WebP — 둘 다 이미 작아서 unoptimized.
 * 장식이라 alt="" — 같은 내용을 제목 글자가 말한다.
 */
export const RoomPreviewCard = ({
  href,
  isOwner,
  ownerName,
  bookCount,
  style,
  snapshot = null,
  started = true,
  sharePath,
}: Props) => {
  const { title, detail } = roomPreviewCopy({ isOwner, ownerName, bookCount });
  const image = roomPreviewImage(style, snapshot, bookCount);
  const starter = isRoomPreviewStarter(snapshot, bookCount);
  const action = roomPreviewAction({ isOwner, started });
  return (
    // 공유 버튼은 링크 안에 둘 수 없어서(a 안 button 금지) 카드 위에 따로 얹는다
    <div className='relative'>
      <Link
        href={href}
        prefetch={false}
        className='group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-line bg-card pr-4 transition hover:border-primary/50 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:h-56 md:items-end md:border-0 md:p-7'
      >
        {/* 폰: 작은 그림 */}
        <span className='relative h-24 w-28 shrink-0 overflow-hidden md:hidden'>
          <Image
            src={image.thumb}
            alt=''
            fill
            unoptimized
            className='object-cover object-center'
          />
        </span>
        {/* PC: 넓은 방 배너 — 머리가 가운데 오도록(HJ 12/24) */}
        <span className='absolute inset-0 hidden md:block'>
          <Image
            src={image.wide}
            alt=''
            fill
            unoptimized
            className={`object-cover transition duration-500 group-hover:scale-[1.02] ${
              // 대표 그림은 머리가 42% 높이, 내 방 사진은 처음부터 머리를 가운데 두고 찍는다
              starter ? 'object-[50%_42%]' : 'object-[50%_52%]'
            }`}
          />
          {/* 글자 대비용 왼쪽 그늘 */}
          <span className='absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent' />
        </span>
        <span className='relative min-w-0 flex-1 break-keep py-3 md:py-0'>
          <span className='block font-semibold text-text-strong md:text-xl md:text-white'>
            {title}
          </span>
          <span className='mt-0.5 block text-sm text-text-subtle md:mt-1 md:text-white/85'>
            {detail}
          </span>
        </span>
        <span className='relative flex shrink-0 items-center gap-0.5 text-sm font-medium text-primary md:rounded-full md:bg-white md:px-4 md:py-2 md:text-primary'>
          <span
            className={action === '시작하기' ? undefined : 'hidden md:inline'}
          >
            {action}
          </span>
          <ChevronRight aria-hidden className='size-4' />
        </span>
      </Link>
      {sharePath && (
        <ShareButton
          path={sharePath}
          title='내 자라는 서재 주소 공유'
          location='growing_room'
          variant='outline'
          className='absolute left-2 top-2 size-8 rounded-full border-0 bg-white/90 md:left-auto md:right-4 md:top-4 md:size-9'
        />
      )}
    </div>
  );
};
