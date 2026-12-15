import { describe, expect, it } from 'vitest';

import { imacWallpaper, sceneAssets } from '../config/sceneAssets';
import {
  currentDeskSetup,
  DEFAULT_PROPS,
  DESK_SETUPS,
  isPropVisible,
  resolveDeskProps,
  toggleProp,
} from './props';
import { readRoomDecor } from './roomDecor';

const part = (id: string) => sceneAssets.props.find((p) => p.id === id)!;

describe('책상 모드', () => {
  it('기본은 독서 모드', () => {
    expect(currentDeskSetup(DEFAULT_PROPS)).toBe('reading');
  });

  it('작업 모드로 바꾸면 독서대가 꺼지고 아이맥·키보드·마우스가 켜진다', () => {
    const props = { ...DEFAULT_PROPS, ...DESK_SETUPS.computer };
    expect(currentDeskSetup(props)).toBe('computer');
    expect(isPropVisible(part('reading-stand'), props)).toBe(false);
    expect(isPropVisible(part('computer'), props)).toBe(true);
  });
});

describe('읽는 방식', () => {
  it('전자책이면 독서대·아이맥을 끄고 리더만 켠다', () => {
    const props = { ...DEFAULT_PROPS, ...DESK_SETUPS.ebook };
    expect(currentDeskSetup(props)).toBe('ebook');
    expect(isPropVisible(part('reading-stand'), props)).toBe(false);
    expect(isPropVisible(part('computer'), props)).toBe(false);
    expect(props.ereader).toBe(true);
  });
});

describe('소품 토글', () => {
  it('독서대를 켜면 아이맥·키보드·마우스가 꺼진다', () => {
    const props = toggleProp(
      { ...DEFAULT_PROPS, ...DESK_SETUPS.computer },
      'reading-stand',
      true
    );
    expect(props).toMatchObject({
      'reading-stand': true,
      computer: false,
      keyboard: false,
      mouse: false,
    });
  });

  it('아이맥 세트를 켜고 끌 때 세 소품을 함께 바꾼다', () => {
    const props = toggleProp(DEFAULT_PROPS, 'computer', true);
    expect(props).toMatchObject(DESK_SETUPS.computer);
    expect(currentDeskSetup(props)).toBe('computer');
    const off = toggleProp(props, 'computer', false);
    expect(off).toMatchObject({ computer: false, keyboard: false, mouse: false });
  });

  it.each(['computer', 'keyboard', 'mouse'])('예전 %s 설정에서 아이맥 세트를 복원한다', (id) => {
    const saved = { ...DEFAULT_PROPS, [id]: true, 'floor-lamp': true };
    expect(resolveDeskProps(saved)).toMatchObject(DESK_SETUPS.computer);
    expect(readRoomDecor({ deskSetup: id }).deskSetup).toBe('computer');
    expect(sceneAssets.props.some(({ id }) => id === 'floor-lamp')).toBe(false);
    expect(isPropVisible(part('desk-lamp'), saved)).toBe(true);
  });

  it('전자책 모드에서 아이맥을 켜면 리더가 함께 놓이지 않는다', () => {
    const props = toggleProp(DESK_SETUPS.ebook, 'keyboard', true);
    expect(props).toMatchObject(DESK_SETUPS.computer);
  });

  it('항아리를 켜도 책상 조명은 켜진 채로 둔다', () => {
    const props = toggleProp(DEFAULT_PROPS, 'vase', true);
    expect(isPropVisible(part('vase'), props)).toBe(true);
    expect(isPropVisible(part('desk-lamp'), props)).toBe(true);
  });

  it('끌 때는 다른 소품을 건드리지 않는다', () => {
    const props = toggleProp(DEFAULT_PROPS, 'mug', false);
    expect(props).toEqual({ ...DEFAULT_PROPS, mug: false });
  });

  it('defaultVisible:false 소품(독서대·고양이집)은 값이 없으면 꺼짐', () => {
    expect(isPropVisible(part('reading-stand'), {})).toBe(false);
    expect(isPropVisible(part('rug'), {})).toBe(true);
  });
});

describe('아이맥 바탕화면', () => {
  it.each([
    [0, 'night'], [299, 'night'], [300, 'dawn'], [480, 'morning'],
    [660, 'noon'], [840, 'afternoon'], [1020, 'sunset'], [1200, 'night'],
  ])('서울 시각 %i분에 %s 화면을 쓴다', (minutes, name) => {
    expect(imacWallpaper(minutes)).toMatch(new RegExp(`/imac-${name}-v2\.webp$`));
  });
});
