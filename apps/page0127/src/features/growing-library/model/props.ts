import { type PropPart, sceneAssets } from '../config/sceneAssets';

/** 소품 id → 켜짐 여부. 없는 id 는 소품의 기본값(defaultVisible, 없으면 켜짐)을 따른다 */
export type PropVisibility = Record<string, boolean>;

export type DeskSetup = 'reading' | 'computer' | 'ebook' | 'none';

export const IMAC_PART_IDS = ['computer', 'keyboard', 'mouse'] as const;

/**
 * 책상 구성 = 읽는 방식(HJ 12/8 C안) — 종이책은 독서대, 오디오북·작업은 아이맥·키보드·마우스(+헤드셋),
 * 전자책은 작은 거치대에 세운 전자책 리더. 리더(ereader)는 그림 파일이 아닌 코드 그림이라
 * sceneAssets 에 없고, LibraryScene 이 이 값을 보고 직접 그린다. 나중엔 책 기록의 "읽은 방식"으로 고른다.
 */
export const DESK_SETUPS: Record<DeskSetup, PropVisibility> = {
  none: {
    'reading-stand': false,
    computer: false,
    keyboard: false,
    mouse: false,
    ereader: false,
  },
  reading: {
    'reading-stand': true,
    computer: false,
    keyboard: false,
    mouse: false,
    ereader: false,
  },
  computer: {
    'reading-stand': false,
    computer: true,
    keyboard: true,
    mouse: true,
    ereader: false,
  },
  ebook: {
    'reading-stand': false,
    computer: false,
    keyboard: false,
    mouse: false,
    ereader: true,
  },
};

/** 시안 첫 화면과 같은 기본값: 독서 모드, 항아리 끔, 고양이집 켬 */
export const DEFAULT_PROPS: PropVisibility = {
  vase: false,
  'cat-house': true,
  ...DESK_SETUPS.reading,
};

/** 이전 미리보기에서 세 소품 중 일부만 켜 둔 경우, 같은 책상 위에 세트를 복원한다. */
export const resolveDeskProps = (props: PropVisibility): PropVisibility =>
  IMAC_PART_IDS.some((id) => props[id])
    ? { ...props, ...DESK_SETUPS.computer }
    : props;

export const isPropVisible = (part: PropPart, props: PropVisibility) =>
  props[part.id] ?? part.defaultVisible ?? true;

/**
 * 소품 하나를 켜고 끈다.
 *
 * 켤 때는 같은 자리를 다투는 소품을 함께 끈다 — 책상 왼쪽에는 라디오와 조명 중 하나만,
 * 독서대를 켜면 아이맥·키보드·마우스는 꺼진다(그림이 겹쳐 놓이기 때문).
 * 반대 방향(아이맥을 켜면 독서대가 꺼짐)도 excludes 를 양쪽에서 확인해 같은 규칙으로 처리한다.
 */
export const toggleProp = (
  props: PropVisibility,
  id: string,
  visible: boolean,
  parts: PropPart[] = sceneAssets.props
): PropVisibility => {
  if (IMAC_PART_IDS.some((part) => part === id)) {
    return visible
      ? { ...props, ...DESK_SETUPS.computer }
      : { ...props, computer: false, keyboard: false, mouse: false };
  }
  if (id === 'reading-stand' && visible) {
    return { ...props, ...DESK_SETUPS.reading };
  }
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

/** 지금 소품 상태가 어느 책상 구성과 같은지 확인한다. */
export const currentDeskSetup = (props: PropVisibility): DeskSetup | null => {
  const resolved = resolveDeskProps(props);
  for (const [setup, values] of Object.entries(DESK_SETUPS)) {
    if (Object.entries(values).every(([id, on]) => resolved[id] === on)) {
      return setup as DeskSetup;
    }
  }
  return null;
};
