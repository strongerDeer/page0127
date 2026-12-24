/**
 * 내 방 사진 — 서재 맨 위 카드에 대표 그림 대신 "진짜 내 방"을 보여 주기 위한 규칙(HJ 12/24 A안).
 *
 * 왜 사진을 저장해 두나:
 * - 서재 페이지에서 방(SVG)을 그대로 그리면 책 데이터를 한 번 더 불러와 서재가 느려진다.
 * - 그래서 주인이 방에 들어왔을 때, 방문자용으로 비공개 책을 가린 장면을 작은 그림 두 장으로 찍어
 *   Storage(room-snapshots, 공개 읽기)에 올려 두고, 카드는 그 그림만 불러온다.
 * - 방이 바뀌었는지는 "열쇠"로 본다. 책·스타일·아바타·소품이 같으면 다시 찍지 않는다.
 */

export const ROOM_SNAPSHOT_BUCKET = 'room-snapshots';

export type RoomSnapshotKind = 'thumb' | 'wide';
export type RoomSnapshotUrls = Record<RoomSnapshotKind, string>;

/**
 * 장면 좌표(가로 540 x 세로 960)에서 자를 곳. 아바타는 x 215~325(가운데 270), 머리 위가 y 510쯤.
 * thumb: 폰 카드 왼쪽 그림(560x480 비율) — 책상·의자·러그까지.
 * wide: PC 배너(1600x680 비율) — 머리가 세로 가운데에 오게.
 */
export const ROOM_SNAPSHOT_CROPS: Record<
  RoomSnapshotKind,
  { x: number; y: number; w: number; h: number; outWidth: number }
> = {
  thumb: { x: 125, y: 470, w: 290, h: 249, outWidth: 560 },
  wide: { x: 0, y: 425, w: 540, h: 230, outWidth: 1600 },
};

type KeyInput = {
  books: readonly { id: string; is_masked?: boolean }[];
  style: string;
  avatar: string | null | undefined;
  look: unknown;
  decor: unknown;
};

/** 짧은 해시(djb2) — 보안용이 아니라 "바뀌었나"만 본다 */
const hash = (text: string) => {
  let value = 5381;
  for (let index = 0; index < text.length; index += 1) {
    value = (value * 33) ^ text.charCodeAt(index);
  }
  return (value >>> 0).toString(36);
};

/** 그리는 방식이 바뀌면 올린다 — 책이 그대로여도 모든 방 사진을 다시 찍는다(2: 12/24 책등 흰 띠 수정). */
export const ROOM_SNAPSHOT_VERSION = 2;

export const roomSnapshotKey = ({ books, style, avatar, look, decor }: KeyInput) =>
  `v${ROOM_SNAPSHOT_VERSION}-${hash(
    JSON.stringify([
      books.map(({ id, is_masked }) => `${id}${is_masked ? '*' : ''}`),
      style,
      avatar ?? null,
      look ?? null,
      decor ?? null,
    ])
  )}`;

export const isRoomSnapshotKey = (value: unknown): value is string =>
  typeof value === 'string' && /^v\d+-[a-z0-9]{1,32}$/.test(value);

export const roomSnapshotPath = (userId: string, kind: RoomSnapshotKind) =>
  `${userId}/${kind}.webp`;

export const roomSnapshotUrls = (
  supabaseUrl: string,
  userId: string,
  savedAt: string | null
): RoomSnapshotUrls | null => {
  const version = savedAt ? Date.parse(savedAt) : NaN;
  if (!Number.isFinite(version)) return null;
  const url = (kind: RoomSnapshotKind) =>
    `${supabaseUrl}/storage/v1/object/public/${ROOM_SNAPSHOT_BUCKET}/${roomSnapshotPath(userId, kind)}?v=${version}`;
  return { thumb: url('thumb'), wide: url('wide') };
};
