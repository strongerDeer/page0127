import { describe, expect, it } from 'vitest';

import { sceneAssets } from '../config/sceneAssets';
import {
  currentDeskSetup,
  DEFAULT_PROPS,
  DESK_SETUPS,
  isPropVisible,
  toggleProp,
} from './props';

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

  it('아이맥을 켜면 독서대가 꺼진다(반대 방향도 같은 규칙)', () => {
    const props = toggleProp(DEFAULT_PROPS, 'computer', true);
    expect(props['reading-stand']).toBe(false);
    expect(currentDeskSetup(props)).toBeNull();
  });

  it('책상 왼쪽은 항아리와 조명 중 하나만', () => {
    const props = toggleProp(DEFAULT_PROPS, 'vase', true);
    expect(props.vase).toBe(true);
    expect(props['desk-lamp']).toBe(false);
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
