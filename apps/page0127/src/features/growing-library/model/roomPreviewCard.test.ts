import { describe, expect, it } from 'vitest';

import { roomPreviewCopy, roomPreviewImage } from './roomPreviewCard';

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
      thumb: '/images/library-preview/room-card-blue-v2.webp',
      wide: '/images/library-preview/room-banner-blue-v1.webp',
    });
    expect(roomPreviewImage('brown').thumb).toBe('/images/library-preview/room-card-walnut-v2.webp');
    expect(roomPreviewImage('brown').wide).toBe('/images/library-preview/room-banner-walnut-v1.webp');
    expect(roomPreviewImage(undefined).thumb).toBe('/images/library-preview/room-card-blue-v2.webp');
  });
});
