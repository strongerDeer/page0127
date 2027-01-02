import type { RoomSnapshotUrls } from './roomSnapshot';
import type { RoomStyle } from './roomStyle';

/**
 * 서재(/아이디) 맨 위 "자라는 서재" 미리보기 카드 문구 — 2026-12-24 HJ B안(방 미리보기 카드).
 * 그림은 저장해 둔 내 방 사진(roomSnapshot), 없거나 책장이 비면 블루·브라운 대표 그림.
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

const DIR = '/images/library-preview';

/**
 * 인물(책상에 앉은 아바타) 중심 그림 — HJ 12/24 "창문 말고 인물 중심".
 * thumb: 폰 카드 왼쪽 작은 그림, wide: PC 넓은 방 배너(가로 1600px).
 */
const PREVIEW_IMAGE: Record<RoomStyle, { thumb: string; wide: string }> = {
  blue: { thumb: `${DIR}/room-card-blue-v3.webp`, wide: `${DIR}/room-banner-blue-v2.webp` },
  brown: { thumb: `${DIR}/room-card-walnut-v3.webp`, wide: `${DIR}/room-banner-walnut-v2.webp` },
};

/** 대표 그림을 쓰는 경우: 방 사진이 아직 없거나(방에 들어간 적 없음) 책장이 비었을 때(HJ 12/24) */
export const isRoomPreviewStarter = (snapshot: RoomSnapshotUrls | null, bookCount: number) =>
  !snapshot || bookCount === 0;

export const roomPreviewImage = (
  style: RoomStyle | undefined,
  snapshot: RoomSnapshotUrls | null = null,
  bookCount = 0,
  emptyRoomPhoto = false
) => (snapshot && (bookCount > 0 || emptyRoomPhoto) ? snapshot : PREVIEW_IMAGE[style ?? 'blue']);

/** 시작 = 아바타를 고른 적 있음(HJ 12/24). 사진이 아직 없어도 이미 시작한 주인에게는 들어가기 */
export const roomPreviewAction = ({ isOwner, started }: { isOwner: boolean; started: boolean }) =>
  isOwner && !started ? '시작하기' : '들어가기';

/**
 * 공개 방(/아이디/room) 링크 미리보기(og:image) — HJ 12/24 "내 방 사진 그대로".
 * 사진(PC 배너)이 있으면 그것, 없으면 스타일 대표 배너. 둘 다 1600×680.
 */
export const roomShareImage = (style: RoomStyle | undefined, snapshot: RoomSnapshotUrls | null) => ({
  url: snapshot?.wide ?? PREVIEW_IMAGE[style ?? 'blue'].wide,
  width: 1600,
  height: 680,
});
