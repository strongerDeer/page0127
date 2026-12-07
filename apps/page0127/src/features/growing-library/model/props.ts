import { type PropPart, sceneAssets } from '../config/sceneAssets';

/** 소품 id → 켜짐 여부. 없는 id 는 소품의 기본값(defaultVisible, 없으면 켜짐)을 따른다 */
export type PropVisibility = Record<string, boolean>;

export type DeskSetup = 'reading' | 'computer';

/** 책상 구성 — 독서 모드는 독서대, 작업 모드는 아이맥·키보드·마우스 */
export const DESK_SETUPS: Record<DeskSetup, PropVisibility> = {
  reading: {
    'reading-stand': true,
    computer: false,
    keyboard: false,
    mouse: false,
  },
  computer: {
    'reading-stand': false,
    computer: true,
    keyboard: true,
    mouse: true,
  },
};

/** 시안 첫 화면과 같은 기본값: 독서 모드, 항아리 끔, 고양이집 켬 */
export const DEFAULT_PROPS: PropVisibility = {
  vase: false,
  'cat-house': true,
  ...DESK_SETUPS.reading,
};

export const isPropVisible = (part: PropPart, props: PropVisibility) =>
  props[part.id] ?? part.defaultVisible ?? true;

/**
 * 소품 하나를 켜고 끈다.
 *
 * 켤 때는 같은 자리를 다투는 소품을 함께 끈다 — 책상 왼쪽에는 항아리와 조명 중 하나만,
 * 독서대를 켜면 아이맥·키보드·마우스는 꺼진다(그림이 겹쳐 놓이기 때문).
 * 반대 방향(아이맥을 켜면 독서대가 꺼짐)도 excludes 를 양쪽에서 확인해 같은 규칙으로 처리한다.
 */
export const toggleProp = (
  props: PropVisibility,
  id: string,
  visible: boolean,
  parts: PropPart[] = sceneAssets.props
): PropVisibility => {
  const next = { ...props, [id]: visible };
  const prop = parts.find((part) => part.id === id);
  if (!visible || !prop) return next;

  for (const other of parts) {
    if (other.id === prop.id) continue;
    const sameGroup =
      prop.exclusiveGroup && other.exclusiveGroup === prop.exclusiveGroup;
    if (
      sameGroup ||
      prop.excludes?.includes(other.id) ||
      other.excludes?.includes(prop.id)
    ) {
      next[other.id] = false;
    }
  }
  return next;
};

/** 지금 소품 상태가 어느 책상 구성과 같은지(둘 다 아니면 null) */
export const currentDeskSetup = (props: PropVisibility): DeskSetup | null => {
  for (const [setup, values] of Object.entries(DESK_SETUPS)) {
    if (Object.entries(values).every(([id, on]) => props[id] === on)) {
      return setup as DeskSetup;
    }
  }
  return null;
};
