import { describe, expect, it } from 'vitest';

import {
  canTakeRoomSnapshot,
  isEmptyRoomPhoto,
  isRoomSnapshotKey,
  ROOM_SNAPSHOT_CROPS,
  ROOM_SNAPSHOT_VERSION,
  roomSnapshotKey,
  roomSnapshotPath,
  roomSnapshotUrls,
} from './roomSnapshot';

const base = {
  books: [
    { id: 'a', is_masked: false },
    { id: 'private-0', is_masked: true },
  ],
  style: 'blue' as const,
  avatar: 'woman',
  look: { hair: 'bun' },
  decor: { choices: {}, shelf: null },
};

describe('방 사진 열쇠', () => {
  it('같은 방이면 같은 열쇠, 책·스타일·소품이 바뀌면 다른 열쇠', () => {
    const key = roomSnapshotKey(base);
    expect(roomSnapshotKey({ ...base })).toBe(key);
    expect(roomSnapshotKey({ ...base, style: 'brown' })).not.toBe(key);
    expect(roomSnapshotKey({ ...base, books: base.books.slice(0, 1) })).not.toBe(key);
    expect(roomSnapshotKey({ ...base, decor: { choices: { rug: 'rug' }, shelf: null } })).not.toBe(key);
    expect(isRoomSnapshotKey(key)).toBe(true);
    // 앞선 방식으로 다시 찍은 사진도 새 책등 색 보정을 적용한다.
    expect(key.startsWith(`v${ROOM_SNAPSHOT_VERSION}-`)).toBe(true);
    expect(key).not.toMatch(/^v2-/);
  });

  it('빈 방에서 찍은 사진만 0권일 때 표시하고 책상 변경도 구분한다', () => {
    const empty = roomSnapshotKey({ ...base, books: [] });
    const desk = roomSnapshotKey({ ...base, books: [], desk: { reading: ['a'], wanted: [] } });
    expect(isRoomSnapshotKey(empty)).toBe(true);
    expect(isEmptyRoomPhoto(empty)).toBe(true);
    expect(isEmptyRoomPhoto(desk)).toBe(true);
    expect(desk).not.toBe(empty);
    expect(isEmptyRoomPhoto(roomSnapshotKey(base))).toBe(false);
    expect(isEmptyRoomPhoto(null)).toBe(false);
  });

  it('서버는 짧은 열쇠 모양만 받는다', () => {
    expect(isRoomSnapshotKey('v1-abc123')).toBe(true);
    expect(isRoomSnapshotKey('')).toBe(false);
    expect(isRoomSnapshotKey('v1-'.padEnd(80, 'a'))).toBe(false);
    expect(isRoomSnapshotKey('../etc')).toBe(false);
    expect(isRoomSnapshotKey(1)).toBe(false);
  });
});

describe('방 사진 자르기', () => {
  it('폰 작은 그림과 PC 배너 모두 인물(장면 가로 가운데 270)을 가운데에 둔다', () => {
    for (const crop of Object.values(ROOM_SNAPSHOT_CROPS)) {
      expect(crop.x + crop.w / 2).toBe(270);
    }
    expect(ROOM_SNAPSHOT_CROPS.wide.w / ROOM_SNAPSHOT_CROPS.wide.h).toBeCloseTo(1600 / 680, 1);
  });
});

describe('방 사진 주소', () => {
  it('주인 폴더 아래 두 장, 저장 시각으로 캐시를 깬다', () => {
    expect(roomSnapshotPath('u1', 'thumb')).toBe('u1/thumb.webp');
    expect(roomSnapshotPath('u1', 'wide')).toBe('u1/wide.webp');
    expect(
      roomSnapshotUrls('https://x.supabase.co', 'u1', '2026-12-24T03:00:00.000Z')
    ).toEqual({
      thumb: 'https://x.supabase.co/storage/v1/object/public/room-snapshots/u1/thumb.webp?v=1798081200000',
      wide: 'https://x.supabase.co/storage/v1/object/public/room-snapshots/u1/wide.webp?v=1798081200000',
    });
  });

  it('저장한 적 없으면 주소도 없다', () => {
    expect(roomSnapshotUrls('https://x.supabase.co', 'u1', null)).toBeNull();
  });
});

describe('방 사진을 찍을 때', () => {
  const idle = {
    visitorView: false,
    source: 'mine' as const,
    view: 'room' as const,
    panelOpen: false,
    exporting: false,
    timelapse: false,
  };
  it('기본 방 보기에서 찍는다', () => {
    expect(canTakeRoomSnapshot(idle)).toBe(true);
  });
  // 책이 많아 양옆 확장 선반이 생긴 방은 항상 넓은 보기로 열린다(HJ 290권, 12/24 사진이 한 번도 안 찍힘).
  it('넓은 보기(양옆 확장)에서도 찍는다', () => {
    expect(canTakeRoomSnapshot({ ...idle, view: 'wide' })).toBe(true);
  });
  it('방문자·데모·패널·내보내기·타임랩스 중에는 찍지 않는다', () => {
    expect(canTakeRoomSnapshot({ ...idle, visitorView: true })).toBe(false);
    expect(canTakeRoomSnapshot({ ...idle, source: 'demo' })).toBe(false);
    expect(canTakeRoomSnapshot({ ...idle, panelOpen: true })).toBe(false);
    expect(canTakeRoomSnapshot({ ...idle, exporting: true })).toBe(false);
    expect(canTakeRoomSnapshot({ ...idle, timelapse: true })).toBe(false);
  });
});
