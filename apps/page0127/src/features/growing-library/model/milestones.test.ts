import { describe, expect, it } from 'vitest';

import {
  FIRST_RELEASE_ROOM_REWARDS,
  isUnlocked,
  lockedProps,
  nextMilestone,
  ROOM_REWARDS,
  unlockCount,
  unlockedBetween,
} from './milestones';
import {
  eligibleRoomDecor,
  hiddenRoomRewardProps,
  isRoomTasteHidden,
  readRoomDecor,
  roomDecorFor,
  setRoomRewardHidden,
  setRoomTasteHidden,
} from './roomDecor';

describe('기록 따라 열리는 소품', () => {
  it('뼈대 소품(책상 등)은 처음부터 열려 있다', () => {
    expect(unlockCount('desk')).toBe(0);
    expect(isUnlocked('desk', 0)).toBe(true);
  });

  it('권수가 닿는 순간 열린다', () => {
    expect(isUnlocked('mug', 4)).toBe(false);
    expect(isUnlocked('mug', 5)).toBe(true);
  });

  it('안 열린 소품만 끈다', () => {
    expect(lockedProps(10)).toEqual({
      'print-olive': false,
      'cat-house': false,
      cat: false,
      vase: false,
    });
    expect(lockedProps(1000)).toEqual({});
  });

  it('다음 소품과 남은 권수를 알려 준다', () => {
    expect(nextMilestone(0)).toEqual({ id: 'rug', count: 1, left: 1 });
    expect(nextMilestone(34)).toEqual({ id: 'lamp-ivory', count: 35, left: 1 });
    expect(nextMilestone(49, ['cat'])).toEqual({
      id: 'mug-sage',
      count: 55,
      left: 6,
    });
    expect(nextMilestone(100)).toBeNull();
  });

  it('권수는 앞에서부터 커진다', () => {
    const counts = ROOM_REWARDS.map((milestone) => milestone.count);
    expect(counts).toEqual([
      1,
      3,
      ...Array.from({ length: 20 }, (_, index) => 5 * (index + 1)),
    ]);
  });

  it('그사이 새로 열린 소품만 고른다', () => {
    expect(unlockedBetween(1, 34)).toEqual([
      'desk-lamp',
      'mug',
      'plant',
      'mug-cream',
      'print-olive',
      'rug-oat-border',
      'cat-house',
    ]);
    expect(unlockedBetween(34, 34)).toEqual([]);
  });
});

describe('서재 소품 배치', () => {
  it('개별 보상과 비운 책상을 저장하고 보상을 다시 놓을 수 있다', () => {
    const decor = readRoomDecor({
      deskSetup: 'none',
      hiddenRewards: ['rug', 'desk-left', 'rug', 'unknown'],
      choices: { rug: 'rug-oat-border' },
    });
    expect(decor.deskSetup).toBe('none');
    expect(decor.hiddenRewards).toEqual(['rug', 'desk-left']);
    expect(hiddenRoomRewardProps(decor)).toEqual({ rug: false, 'desk-lamp': false });
    expect(roomDecorFor(decor, 50).rug).toBeUndefined();
    expect(roomDecorFor(setRoomRewardHidden(decor, 'rug', false), 50).rug?.id).toBe('rug-oat-border');
  });

  it('전자책을 저장하고 예전 키보드선택은 아이맥 세트로 복원한다', () => {
    expect(readRoomDecor({ deskSetup: 'ebook' }).deskSetup).toBe('ebook');
    expect(readRoomDecor({ deskSetup: 'keyboard' }).deskSetup).toBe('computer');
  });

  it('첫 공개에서 기본 소품만 쓰고 저장된 변형은 보존한다', () => {
    const decor = readRoomDecor({ choices: { mug: 'mug-cream' } });
    expect(FIRST_RELEASE_ROOM_REWARDS.map(({ count }) => count)).toEqual([
      1, 3, 5, 10, 20, 30, 50,
    ]);
    const placed = roomDecorFor(decor, 100, FIRST_RELEASE_ROOM_REWARDS);
    expect(placed.mug?.id).toBe('mug');
    expect(placed.vase).toBeUndefined();
    expect(decor.choices.mug).toBe('mug-cream');
    expect(roomDecorFor(decor, 100).mug?.id).toBe('mug-cream');
  });

  it('유효한 소품만 숨기고 자격이 바뀌어도 숨김 설정을 유지한다', () => {
    const decor = readRoomDecor({
      choices: { mug: 'mug-cream' },
      hiddenTastes: ['brushes', 'brushes', 'unknown'],
    });
    expect(decor.hiddenTastes).toEqual(['brushes']);
    expect(isRoomTasteHidden(eligibleRoomDecor(decor, []), 'brushes')).toBe(
      true
    );
    expect(setRoomTasteHidden(decor, 'brushes', false)).toEqual({
      choices: { mug: 'mug-cream' },
      shelf: null,
    });
  });

  it('빈자리에는 처음 열린 소품을 채우고 같은 자리가 열려도 교체하지 않는다', () => {
    expect(
      roomDecorFor({ choices: {}, shelf: null }, 2)['desk-left']
    ).toBeUndefined();
    const placed = roomDecorFor({ choices: {}, shelf: null }, 100);
    expect(placed.mug?.id).toBe('mug');
    expect(placed['desk-left']?.id).toBe('desk-lamp');
    expect(placed.rug?.id).toBe('rug');
    expect(placed.vase?.id).toBe('vase');
  });

  it('선택한 변형과 겹치는 소품은 사용 가능할 때만 기존 배치를 바꾼다', () => {
    const decor = readRoomDecor({
      choices: { mug: 'mug-cream', 'desk-left': 'vase' },
    });
    expect(roomDecorFor(decor, 14).mug?.id).toBe('mug');
    expect(roomDecorFor(decor, 15).mug?.id).toBe('mug-cream');
    expect(roomDecorFor(decor, 99)['desk-left']?.id).toBe('desk-lamp');
    expect(roomDecorFor(decor, 99).vase).toBeUndefined();
    expect(roomDecorFor(decor, 100)['desk-left']?.id).toBe('desk-lamp');
    expect(roomDecorFor(decor, 100).vase?.id).toBe('vase');
  });

  it('권수가 줄면 저장된 변형과 장르 소품을 다시 잠근다', () => {
    const saved = readRoomDecor({
      choices: { mug: 'mug-cream' },
      shelf: 'flowers',
      deskSetup: 'reading',
    });
    const books = Array.from({ length: 15 }, (_, index) => ({
      category: index < 3 ? '한국시' : null,
    }));
    expect(eligibleRoomDecor(saved, books)).toEqual(saved);
    expect(eligibleRoomDecor(saved, books.slice(1))).toEqual({
      choices: {},
      shelf: null,
      deskSetup: 'reading',
    });
  });

  it('저장값에서 모르는 보상과 자리가 맞지 않는 보상을 걸러낸다', () => {
    expect(
      readRoomDecor({
        choices: { mug: 'vase', 'desk-left': 'invalid', rug: 'rug-oat-border' },
        shelf: 'science-globe',
      })
    ).toEqual({ choices: { rug: 'rug-oat-border' }, shelf: null });
    expect(readRoomDecor({ shelf: 'flowers' }).shelf).toBe('flowers');
  });
});
