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
  desk?: { reading: string[]; wanted: string[] };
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

/** 사진에 쓰는 렌더링이 바뀌면 같은 방도 다시 저장한다. */
export const ROOM_SNAPSHOT_VERSION = 4;

// 예전 해시는 최대 7자. 빈 방에서 새로 촬영한 사진만 0권 배너로 허용한다.
const EMPTY_ROOM_PREFIX = `v${ROOM_SNAPSHOT_VERSION}-emptyroom`;
export const isEmptyRoomPhoto = (key: string | null) => !!key?.startsWith(EMPTY_ROOM_PREFIX);

export const roomSnapshotKey = ({ books, desk, style, avatar, look, decor }: KeyInput) =>
  `${books.length ? 'v' + ROOM_SNAPSHOT_VERSION + '-' : EMPTY_ROOM_PREFIX}${hash(
    JSON.stringify([
      books.map(({ id, is_masked }) => `${id}${is_masked ? '*' : ''}`),
      style,
      avatar ?? null,
      look ?? null,
      decor ?? null,
      ...(desk && (desk.reading.length || desk.wanted.length) ? [desk] : []),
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

/**
 * 방이 자리 잡은 상태인지 — 주인이 내 책으로 방을 보고 있고, 다른 창·내보내기·타임랩스가 없을 때.
 * 보기는 room·wide 둘 다 찍는다. 책이 많아 양옆 확장 선반이 생긴 방은 항상 wide 로 열려서,
 * room 만 허용하면 그런 방은 사진이 영영 찍히지 않는다(12/24). 자르는 위치는 장면 좌표라 보기와 무관하다.
 */
export const canTakeRoomSnapshot = ({
  visitorView,
  source,
  view,
  panelOpen,
  exporting,
  timelapse,
}: {
  visitorView: boolean | undefined;
  source: 'mine' | 'demo';
  view: 'room' | 'wide';
  panelOpen: boolean;
  exporting: boolean;
  timelapse: boolean;
}) =>
  !visitorView &&
  source === 'mine' &&
  (view === 'room' || view === 'wide') &&
  !panelOpen &&
  !exporting &&
  !timelapse;
