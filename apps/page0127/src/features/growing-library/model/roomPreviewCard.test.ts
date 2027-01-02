import { describe, expect, it } from 'vitest';

import {
  roomPreviewAction,
  roomPreviewCopy,
  roomPreviewImage,
  roomShareImage,
} from './roomPreviewCard';

describe('서재 위 자라는 서재 미리보기 카드', () => {
  it('주인에게는 내 방, 꽂힌 권수를 보여 준다', () => {
    expect(roomPreviewCopy({ isOwner: true, ownerName: 'HJ', bookCount: 288 })).toEqual({
      title: '내 자라는 서재',
      detail: '책장에 288권이 꽂혀 있어요',
    });
  });

  it('주인이 아직 0권이면 첫 책을 권한다', () => {
    expect(roomPreviewCopy({ isOwner: true, ownerName: 'HJ', bookCount: 0 }).detail).toBe(
      '첫 책을 꽂으면 방이 자라기 시작해요'
    );
  });

  it('방문자에게는 주인 이름의 방으로 보인다', () => {
    expect(roomPreviewCopy({ isOwner: false, ownerName: '민지', bookCount: 3 })).toEqual({
      title: '민지님의 자라는 서재',
      detail: '책장에 3권이 꽂혀 있어요',
    });
    expect(roomPreviewCopy({ isOwner: false, ownerName: '민지', bookCount: 0 }).detail).toBe(
      '아직 책을 기다리는 방이에요'
    );
  });

  it('주인이 고른 스타일의 인물 중심 그림을 쓰고, 모르면 블루', () => {
    expect(roomPreviewImage('blue')).toEqual({
      thumb: '/images/library-preview/room-card-blue-v3.webp',
      wide: '/images/library-preview/room-banner-blue-v2.webp',
    });
    expect(roomPreviewImage('brown').thumb).toBe('/images/library-preview/room-card-walnut-v3.webp');
    expect(roomPreviewImage('brown').wide).toBe('/images/library-preview/room-banner-walnut-v2.webp');
    expect(roomPreviewImage(undefined).thumb).toBe('/images/library-preview/room-card-blue-v3.webp');
  });

  it('저장된 내 방 사진이 있으면 대표 그림 대신 그 사진을 쓴다', () => {
    const snapshot = { thumb: 'https://x/thumb.webp?v=1', wide: 'https://x/wide.webp?v=1' };
    expect(roomPreviewImage('brown', snapshot, 3)).toEqual(snapshot);
  });

  it('방 사진이 없거나 책장이 비었으면 대표 그림 (HJ 12/24)', () => {
    const snapshot = { thumb: 't', wide: 'w' };
    expect(roomPreviewImage('blue', null, 5).thumb).toContain('room-card-blue');
    expect(roomPreviewImage('blue', snapshot, 0).thumb).toContain('room-card-blue');
    expect(roomPreviewImage('blue', snapshot, 0, true)).toEqual(snapshot);
  });

  it('아바타를 고르기 전(시작 전)인 주인에게만 시작하기 (HJ 12/24)', () => {
    expect(roomPreviewAction({ isOwner: true, started: false })).toBe('시작하기');
    expect(roomPreviewAction({ isOwner: true, started: true })).toBe('들어가기');
    expect(roomPreviewAction({ isOwner: false, started: false })).toBe('들어가기');
  });

  it('공유 미리보기 그림: 내 방 PC 사진, 없으면 스타일 대표 배너 (HJ 12/24)', () => {
    expect(roomShareImage('blue', { thumb: 't', wide: 'https://x/wide.webp?v=1' })).toEqual({
      url: 'https://x/wide.webp?v=1',
      width: 1600,
      height: 680,
    });
    expect(roomShareImage('brown', null).url).toBe('/images/library-preview/room-banner-walnut-v2.webp');
  });
});
