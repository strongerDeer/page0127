'use client';

import Image from 'next/image';
import Link, { useLinkStatus } from 'next/link';

import { LoaderCircle, Maximize2 } from 'lucide-react';

import { ShareButton } from '@/features/share/ui/ShareButton';

import { roomPreviewCopy, roomPreviewImage } from '../model/roomPreviewCard';

import type { RoomSnapshotUrls } from '../model/roomSnapshot';
import type { RoomStyle } from '../model/roomStyle';

type Props = {
  href: string;
  isOwner: boolean;
  ownerName: string;
  bookCount: number;
  style?: RoomStyle;
  /** 0권일 땐 빈 방에서 새로 만든 사진만 보여 준다. */
  emptyRoomPhoto?: boolean;
  snapshot?: RoomSnapshotUrls | null;
  /** 아바타를 고른 적 있는가 — 없으면 주인에게 시작하기 */
  started?: boolean;
  /** 주인에게만: 남에게 보여 줄 공개 방 주소(/아이디/room) — 카드에서 바로 공유·복사(HJ 12/24) */
  sharePath?: string;
};

/**
 * 서재 맨 위 자라는 서재 입구. 전체 화면으로 연결한다.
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
  emptyRoomPhoto,
  started = true,
  sharePath,
}: Props) => {
  const { title, detail } = roomPreviewCopy({ isOwner, ownerName, bookCount });
  const image = roomPreviewImage(style, snapshot, bookCount, emptyRoomPhoto);
  return (
    <div data-room className='relative overflow-hidden md:rounded-t-3xl'>
      <Link
        href={href}
        prefetch={false}
        aria-label={title + ' · ' + detail + ' · 방 크게 보기'}
        className='group relative block h-[clamp(215px,62vw,320px)] overflow-hidden focus-visible:outline-offset-[-3px]'
      >
        <Image
          src={image.wide}
          alt=''
          fill
          unoptimized
          priority
          className='object-cover object-[50%_52%] transition-transform duration-500 motion-safe:group-hover:scale-[1.015]'
        />
        <RoomLinkLabel customize={isOwner && !started} />
      </Link>
      {sharePath && (
        <ShareButton
          path={sharePath}
          title='내 자라는 서재 주소 공유'
          location='growing_room'
          variant='outline'
          className='absolute top-4 right-4 size-9 rounded-full'
        />
      )}
    </div>
  );
};

const RoomLinkLabel = ({ customize }: { customize: boolean }) => {
  const { pending } = useLinkStatus();
  const Icon = pending ? LoaderCircle : Maximize2;
  return (
    <span
      role='status'
      className='absolute right-4 bottom-[58px] inline-flex items-center gap-1.5 rounded-full bg-slate-900/85 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm md:right-6 md:bottom-12 md:text-sm'
    >
      <Icon
        aria-hidden
        size={15}
        className={pending ? 'motion-safe:animate-spin' : undefined}
      />
      {pending ? '방 여는 중…' : customize ? '방 꾸미기' : '방 크게 보기'}
    </span>
  );
};
