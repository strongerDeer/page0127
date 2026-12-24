import type { RoomStyle } from './roomStyle';

/**
 * 서재(/아이디) 맨 위 "자라는 서재" 미리보기 카드 문구 — 2026-12-24 HJ B안(방 미리보기 카드).
 * 그림은 블루·브라운 대표 그림 1장씩(실제 방을 그리면 서재 페이지가 무거워진다).
 */
export const roomPreviewCopy = ({
  isOwner,
  ownerName,
  bookCount,
}: {
  isOwner: boolean;
  ownerName: string;
  bookCount: number;
}) => ({
  title: isOwner ? '내 자라는 서재' : `${ownerName}님의 자라는 서재`,
  detail:
    bookCount > 0
      ? `책장에 ${bookCount}권이 꽂혀 있어요`
      : isOwner
        ? '첫 책을 꽂으면 방이 자라기 시작해요'
        : '아직 책을 기다리는 방이에요',
});

const PREVIEW_IMAGE: Record<RoomStyle, string> = {
  blue: '/images/library-preview/room-card-blue-v1.webp',
  brown: '/images/library-preview/room-card-walnut-v1.webp',
};

export const roomPreviewImage = (style: RoomStyle | undefined) =>
  PREVIEW_IMAGE[style ?? 'blue'];
