'use client';

import { type CSSProperties, Fragment, memo, useContext, useEffect, useId, useLayoutEffect, useState } from 'react';
import { preload } from 'react-dom';

import { PRIVATE_BOOK_TITLE } from '@/entities/book/model/maskPrivateBook';
import { PrivateBookLock } from '@/entities/book/ui/PrivateBookLock';

import {
  type BackgroundSeason,
  COAST_LIGHTHOUSE,
  isCityBackground,
  isCoastalBackground,
  isRepaintedSeaBackground,
  isSeaBackground,
  SEA_CLOUD_SKY,
  SEA_LIGHTHOUSE,
  WINDOW_CLOUD,
  WINDOW_DISTANT_BUILDINGS,
  WINDOW_FRAME,
  WINDOW_PANES,
  WINDOW_VIEW,
} from '../config/backgrounds';
import {
  type AvatarGender,
  type AvatarHairstyle,
  avatarLayersFor,
  BOOK_TOPIC_ASSETS,
  CHAIR_BLANKET,
  CHAIR_FOREGROUND,
  EREADER_ART,
  IMAC_SCREEN,
  imacWallpaper,
  PERSONALITY_ASSETS,
  ROOM_SIGNATURE_PROPS,
  type SceneAnchor,
  sceneAssets,
  type ScenePart,
  seasonalKumquat,
  type ShadowSurface,
  TASTE_GLOBE,
  TASTE_LAPTOP,
  TASTE_WORLD_MAP,
} from '../config/sceneAssets';
import {
  basicBookcaseArtwork,
  blueBookcase,
  expandedBookcaseArtwork,
  walnutBookcase,
  walnutPropImages,
} from '../config/walnutBookcase';
import { isPropVisible, type PropVisibility, resolveDeskProps } from '../model/props';
import { ARRIVAL_MS, shelfArrivalDelays } from '../model/replayArrivals';
import { type AvatarHairColor, type AvatarOutfit, type AvatarOutfitColor, avatarWardrobe } from '../model/roomAvatarLook';
import {
  type BookcaseExpansion,
  placeWingBooks,
  WING_OFFSETS,
} from '../model/roomGrowthLayout';
import { ROOM_LOOKS, type RoomPersonality } from '../model/roomPersonality';
import {
  BLUE_ROOM,
  DEFAULT_ROOM_STYLE,
  type RoomStyle,
  WALNUT_ROOM,
} from '../model/roomStyle';
import { shelfBookArt } from '../model/shelfBookArt';
import { centerShelfRun, joinShelfSections } from '../model/shelfContinuity';
import {
  ACCENT_GAP,
  fillShelfRow,
  type RoomPlan,
  SHELF_CATEGORY_DIVIDER_GAP,
  SHELF_CATEGORY_DIVIDER_SIZE,
  SHELF_PROFILE_FRAME,
  SHELF_UNIT,
  type ShelfBook,
  type ShelfCategoryDividers,
  type ShelfFrame,
  type ShelfRow,
  type ShelfSlot,
  type Side,
  slotEnd,
  WALL_LEDGES,
} from '../model/shelfLayout';
import { SHELF_SIGNATURES } from '../model/shelfPropReservations';
import { earnedShelfPlacements, interleaveShelfTastes, placeOnCabinetTops, placeShelfTastes, type ShelfTastePlacement } from '../model/shelfTasteLayout';
import {
  BOOK_TOPIC_IDS,
  isShelfTaste,
  TASTE_EVIDENCE,
  type TasteEvidenceId,
  type TasteId,
} from '../model/tasteProps';
import { formatClock, ROOM_LIGHT, timeOfDayAt } from '../model/timeOfDay';
import { wingShelfDecor, wingTasteShelves } from '../model/wingShelfDecor';
import { AvatarLayers } from './AvatarLayers';
import { BookArt } from './BookArt';
import {
  DESK_STACK_CX,
  DESK_STACK_LEFT_CX,
  DeskBooks,
  type DeskStackKind,
  deskStackOf,
  stackHeight,
} from './DeskBooks';
import { KumquatOrnaments } from './KumquatOrnaments';
import {
  DeskLightFixture,
  deskLightGeometry,
  DeskTaskLight,
  ShelfReadingLights,
} from './ReadingLights';
import { RoomBadgeBoard, type RoomBoardEmptyState } from './RoomBadgeBoard';
import { deskEdgeY, deskFrontY, RoomDesk } from './RoomDesk';
import { RoomFinishFilter } from './RoomFinishFilter';
import { RoomColorGrade } from './RoomFinishing';
import { EdgeBookArt, mobileRoomImage, outsideInitialShelf, RoomImage, RoomMedia } from './RoomMedia';
import { RoomSunlight } from './RoomSunlight';
import {
  NewYearWriting,
  RainyWindowHaze,
  SeaIslandSeason,
  SeasonTint,
  WindowWeather,
  WinterLights,
} from './SeasonEffects';
import { SpineLighting, SpineLightingDefs } from './SpineLighting';
import { LaptopScreenEmission, TasteProp } from './TasteProp';
import { DeskCalendar, WallCalendar } from './WallCalendar';
import { WindowClouds } from './WindowClouds';

import type { CalendarMonth } from '../model/calendar';
import type { CatAppearance } from '../model/catSpot';
import type { GuestNote } from '../model/guestbook';
import type { roomDecorFor } from '../model/roomDecor';
import type { WindowWeatherKind } from '../model/season';
import type { ShareCardInfo } from '../model/shareCard';
import type { Badge, BadgeId } from '@/features/badge/model/badges';

/**
 * 자라는 서재 한 장면(SVG).
 *
 * 시안 scene.js 의 roomSvg 를 React 로 옮겼다. 시안은 SVG 문자열을 만들어 innerHTML 로 바꿔 끼웠고,
 * 바뀐 층(layer)만 골라 바꾸는 비교 코드를 따로 두었다. React 는 그 비교(재조정)를 대신 해 주므로
 * 층마다 <g> 로 나눠 두기만 하면 소품 하나를 켜도 그 <g> 만 바뀐다.
 *
 * 그리는 순서(아래 → 위)가 곧 앞뒤 관계다:
 *   방 → (확장) 양옆 책장 → 수납장 → 책장 → 책 → 벽 선반 판 → 러그 → 바닥 그림자 → 소품 → 아바타
 */

/** 소품을 옮겨 놓기 — 자리·크기·그림(고양이 자세)·좌우 뒤집기. 그림자도 크기에 맞춰 따라간다 */
export type PropPlacement = {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  src?: string;
  flip?: boolean;
};

const placeProp = <T extends ScenePart>(
  part: T,
  placement: PropPlacement | undefined
): T & { flip?: boolean } => {
  if (!placement) return part;
  const w = placement.w ?? part.w;
  const scale = w / part.w;
  return {
    ...part,
    src: placement.src ?? part.src,
    x: placement.x ?? part.x,
    y: placement.y ?? part.y,
    w,
    h: placement.h ?? part.h,
    flip: placement.flip,
    shadow: part.shadow && {
      ...part.shadow,
      contacts: part.shadow.contacts.map(([dx, dy, rx, ry, opacity]) => [
        (placement.flip ? -dx : dx) * scale,
        dy * scale,
        rx * scale,
        ry * scale,
        opacity,
      ]),
    },
  };
};

export type AvatarChoice = AvatarGender | 'none';

export type LibrarySceneProps = {
  plan: RoomPlan;
  personality?: RoomPersonality;
  avatar: AvatarChoice;
  hairstyle?: AvatarHairstyle;
  hairColor?: AvatarHairColor;
  outfit?: AvatarOutfit;
  outfitColor?: AvatarOutfitColor;
  headphones?: boolean;
  props: PropVisibility;
  /** 창밖 배경 그림 주소 */
  background: string;
  /** 창밖 그림이 이미 그 시간대 그림이면 색 막을 씌우지 않는다 */
  backgroundTimed?: boolean;
  /** 장마 그림에 흐린 하늘이 그려져 있으면 창에 회색 막을 겹치지 않는다. */
  backgroundOvercast?: boolean;
  showSeaCloud?: boolean;
  windowTree?: string;
  showDistantBuildings?: boolean;
  /** 양옆 확장(가로로 밀어 보는 서재) — 각 쪽에 꽂을 책 */
  wings?: Record<Side, ShelfBook[]>;
  balanceWingBooks?: boolean;
  categoryDividers?: ShelfCategoryDividers;
  expandedBookcase?: BookcaseExpansion;
  /** 가운데 보기에서도 조밀한 가운데 선반은 그대로 그린다. */
  showExpansion?: boolean;
  /** 실제 서재에서만 화면 양옆에 남는 공간을 채운다. */
  extendBackdrop?: boolean;
  /** 전체 방에서 위아래만 줄여 보는 경우의 장면 좌표 */
  verticalFrame?: { top: number; height: number };
  /** 확장 모드에서 옮겨 둔 소품 자리 */
  propPositions?: Record<string, PropPlacement>;
  animateCatChanges?: boolean;
  visitingCat?: boolean;
  catHasEvidence?: boolean;
  catInteractive?: boolean;
  catAppearance?: CatAppearance;
  onFloorCatReady?: (node: SVGGElement | null) => void;
  label: string;
  /** 서울 기준 자정부터 몇 분 — 빛(새벽·낮·저녁·밤)과 시계 바늘이 여기서 정해진다 */
  minutes: number;
  cloudMinutes?: number;
  /** 조명이 켜진 정도(0 = 끔, 1 = 그 시간대만큼) — 돌려보기 시작에 불이 서서히 켜진다 */
  lampLevel?: number;
  /** 책상 위 탁상 디지털 시계를 놓을지(책상을 끄면 같이 사라진다) */
  showClock: boolean;
  roomStyle?: RoomStyle;
  /** 읽은 장르로 생긴 취향 소품(많이 읽은 순) — 책장 틈·빈 칸에 놓는다 */
  tastes?: TasteId[];
  onPlacedTastesChange?: (ids: TasteId[]) => void;
  hideSeasonalPlant?: boolean;
  placedRewards?: ReturnType<typeof roomDecorFor> | null;
  /** 계절 — 창밖에 날리는 것(벚꽃잎·비·낙엽·눈)과 겨울 전구 */
  season?: BackgroundSeason;
  christmasOrnaments?: boolean;
  replayMonth?: number;
  visibleBookIds?: ReadonlySet<string>;
  layoutTastes?: TasteId[];
  earnedProps?: readonly { id: string; earnedBookId?: string }[];
  reserveVase?: boolean;
  /** 방 빛(밤 색 막)보다 위에 얹는 것 — 1년 돌려보기 달 표시처럼 시간대와 상관없이 또렷해야 하는 것 */
  overlay?: React.ReactNode;
  /** 벽걸이 달력 — 그달 다 읽은 날에 도장 */
  calendar?: CalendarMonth | null;
  onCalendarClick?: () => void;
  /** 프로필 사진 — 왼쪽 벽에 액자로 건다(HJ 12/8) */
  profilePhoto?: string | null;
  /** 프로필 사진을 거는 모양 — 나무 액자 또는 CD 케이스(앨범 표지처럼) */
  profilePhotoStyle?: 'frame' | 'cd';
  /** 여름 장마철 — 흐린 창밖·비·햇빛 무늬 없음·회색빛(HJ 12/8 C안) */
  weather?: WindowWeatherKind;
  /** 새해 기간이면 맞이하는 해 — 창 유리에 흰 마커 글씨 */
  newYear?: number | null;
  /** 1년 돌려보기에서 이번 달에 새로 꽂힌 책 — 위에서 내려와 꽂힌다 */
  freshBookIds?: ReadonlySet<string>;
  insertingBookId?: string;
  /** 책상 위(읽는 중)·옆 바닥(읽고 싶어요) 책 더미 */
  deskBooks?: { reading: ShelfBook[]; wanted: ShelfBook[] };
  onDeskStackClick?: (kind: DeskStackKind) => void;
  /** 책장의 책을 눌렀을 때 — 책 id */
  onBookClick?: (id: string) => void;
  onTasteClick?: (id: TasteEvidenceId, opener: SVGGElement) => void;
  expandedTaste?: TasteEvidenceId | null;
  /** 공유 카드 글자(이름·권수·올해의 책)를 장면 위에 얹는다 — 방 보기에서만 */
  card?: ShareCardInfo;
  yearDisplay?: ShelfBook;
  deskBadges?: Badge[];
  onDeskBadgeClick?: (badgeId: BadgeId) => void;
  boardNotes?: GuestNote[];
  boardEmptyState?: RoomBoardEmptyState;
  unreadGuestbookCount?: number;
  onBoardGuestbook?: () => void;
  readingGoal?: { target: number; completed: number };
  onReadingGoalClick?: () => void;
};

/** 확장 모드에서 장면 양옆으로 늘리는 폭(장면 좌표) */
/**
 * 확장 모드에서 장면 양옆으로 늘리는 폭(장면 좌표).
 * 양옆 책장 바깥 끝에서 장면을 끊는다 — 책장 밖으로 벽·바닥이 더 이어지면 방이 끝없이 늘어난 것처럼 어색했다(HJ, 2026-12-07).
 * 왼쪽 책장은 x = 60 − 130 = −70, 오른쪽 책장은 347 + 130 + 128 = 605 에서 끝난다.
 */
export const PANORAMA_MARGIN = { left: 70, right: 65 } as const;
export const PANORAMA_WIDTH =
  PANORAMA_MARGIN.left + 540 + PANORAMA_MARGIN.right;
export const SCENE_WIDTH = 540;
export const SCENE_HEIGHT = 960;
export const REPLAY_PANORAMA = `scale(${SCENE_WIDTH / PANORAMA_WIDTH}) translate(${PANORAMA_MARGIN.left} 0)`;

// 금귤 원화에서 줄기 아래쪽부터 색 보정을 빼고 화분 입구에 닿기 전에 원래 색으로 복귀한다.
const kumquatCanopyMask = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">'
  + '<linearGradient id="canopy" x2="0" y2="1">'
  + '<stop offset=".59" stop-color="white"/><stop offset=".623" stop-color="white" stop-opacity="0"/>'
  + '</linearGradient><rect width="100" height="100" fill="url(#canopy)"/></svg>'
)}`;

const ImagePart = ({
  part,
  preserve = 'none',
  flip = false,
  clipPath,
}: {
  part: Pick<ScenePart, 'src' | 'x' | 'y' | 'w' | 'h'> & { artFilter?: string };
  preserve?: string;
  flip?: boolean;
  clipPath?: string;
}) => (
  <RoomImage
    href={part.src}
    x={part.x}
    y={part.y}
    width={part.w}
    height={part.h}
    preserveAspectRatio={preserve}
    clipPath={clipPath}
    filter={part.artFilter}
    transform={
      flip ? `translate(${2 * part.x + part.w} 0) scale(-1 1)` : undefined
    }
  />
);

// 453×868 원화에서 화분 입구 바로 위 줄기를 기준으로 나무만 키운다.
const kumquatTransform = ({ x, y, w, h }: ScenePart, month: number) => {
  const pivotX = x + w * 224.5 / 453;
  const pivotY = y + h * 534 / 868;
  // 겨울과 봄의 경계에서는 크기를 유지하고 나머지 달에만 자란다.
  const step = Math.min(12, Math.max(0, month)) - (month >= 3 ? 1 : 0);
  const scale = 0.84 + 0.16 * step / 11;
  return `translate(${pivotX} ${pivotY}) scale(${scale}) translate(${-pivotX} ${-pivotY})`;
};

const ReplayKumquat = ({
  part, month,
}: {
  part: ScenePart & { artFilter?: string };
  month: number;
}) => {
  const id = useId();
  const { x, y, w, h } = part;
  const pivotY = y + h * 534 / 868;
  return (
    <>
      <clipPath id={`${id}-pot`}>
        <rect x={x} y={pivotY} width={w} height={y + h - pivotY} />
      </clipPath>
      <clipPath id={`${id}-branches`}>
        <rect x={x} y={y} width={w} height={pivotY - y + 0.5} />
      </clipPath>
      <ImagePart part={part} clipPath={`url(#${id}-pot)`} />
      <g transform={kumquatTransform(part, month)}>
        <ImagePart part={part} clipPath={`url(#${id}-branches)`} />
      </g>
    </>
  );
};

const AuthorPlate = ({
  shelf,
  expanded,
  onSelect,
}: {
  shelf: NonNullable<RoomPlan['authorShelf']>;
  expanded: boolean;
  onSelect?: LibrarySceneProps['onTasteClick'];
}) => {
  const { frame, name } = shelf;
  const center = (frame.l + frame.r) / 2;
  const w = Math.min(59, frame.r - frame.l - 4);
  const h = w / PERSONALITY_ASSETS.authorPlate.aspect;
  const x = center - w / 2;
  const y = frame.b - 0.9;
  const letters = Array.from(name);
  const shortName =
    letters.length > 9 ? `${letters.slice(0, 8).join('')}…` : name;
  return (
    <g
      data-personality-prop='author-plate'
      data-author-shelf={frame.label}
      data-taste-action={onSelect ? '' : undefined}
      role={onSelect ? 'button' : undefined}
      aria-label={onSelect ? `${name}의 완독 책 보기` : undefined}
      aria-expanded={onSelect ? expanded : undefined}
      aria-controls={
        onSelect && expanded
          ? TASTE_EVIDENCE['author-shelf'].panelId
          : undefined
      }
      tabIndex={onSelect ? 0 : undefined}
      className={
        onSelect ? 'group/plate cursor-pointer outline-hidden' : undefined
      }
      onClick={
        onSelect
          ? (event) => onSelect('author-shelf', event.currentTarget)
          : undefined
      }
      onKeyDown={
        onSelect
          ? (event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              onSelect('author-shelf', event.currentTarget);
            }
          : undefined
      }
    >
      <title>{name}</title>
      {onSelect && (
        <rect
          x={x - 1}
          y={y - 1}
          width={w + 2}
          height={h + 2}
          rx={1}
          fill='transparent'
          pointerEvents='all'
          className='stroke-transparent stroke-1 group-focus-visible/plate:stroke-current'
        />
      )}
      <ImagePart
        part={{ src: PERSONALITY_ASSETS.authorPlate.src, x, y, w, h }}
      />
      <text
        x={center}
        y={y + h * 0.71}
        textAnchor='middle'
        fontSize={Math.min(h * 0.81, (w - 5) / Array.from(shortName).length)}
        fill='#4a3327'
        className='font-serif font-semibold'
      >
        {shortName}
      </text>
    </g>
  );
};

const ChairLayerClips = ({ id, woman }: { id: string; woman: boolean }) => {
  const { width, height, front, opening, womanOpening } = CHAIR_FOREGROUND;
  const path = `${front} ${woman ? womanOpening : opening}`;
  const scale = `scale(${1 / width} ${1 / height})`;

  return (
    <>
      <clipPath id={`${id}-front`} clipPathUnits='objectBoundingBox'>
        <path d={path} clipRule='evenodd' transform={scale} />
      </clipPath>
      <clipPath id={`${id}-behind`} clipPathUnits='objectBoundingBox'>
        <path
          d={`M0 0H${width}V${height}H0Z ${path}`}
          clipRule='evenodd'
          transform={scale}
        />
      </clipPath>
    </>
  );
};

const ChairSeatContact = ({ chair }: { chair: ScenePart & { flip?: boolean } }) => {
  const id = useId();
  const { width, height, front, womanOpening, seatContact } = CHAIR_FOREGROUND;
  const x = chair.flip ? chair.x + chair.w : chair.x;
  const scaleX = (chair.flip ? -chair.w : chair.w) / width;
  return (
    <g
      data-layer='chair-seat-contact'
      aria-hidden='true'
      pointerEvents='none'
      transform={`translate(${x} ${chair.y}) scale(${scaleX} ${chair.h / height})`}
    >
      <defs>
        <clipPath id={`${id}-cushion`}>
          <path d={`${front} ${womanOpening}`} clipRule='evenodd' />
        </clipPath>
        <filter id={`${id}-blur`} x='-10%' y='-50%' width='120%' height='200%'>
          <feGaussianBlur stdDeviation={3.5} />
        </filter>
      </defs>
      <g clipPath={`url(#${id}-cushion)`}>
        <path d={seatContact} fill='#654734' opacity={0.33} filter={`url(#${id}-blur)`} />
      </g>
    </g>
  );
};

const ChairBlanket = ({ chair }: { chair: ScenePart & { artFilter?: string } }) => {
  // 담요 크기는 등받이 폭과 별개로 유지하고, 왼쪽 접힌 부분을 봉 위에 건다.
  const foldId = useId();
  const w = CHAIR_BLANKET.sceneWidth;
  const scale = w / CHAIR_BLANKET.width;
  const railTop = chair.y + chair.h * (3 / 538);
  const art = {
    src: CHAIR_BLANKET.src,
    x: chair.x + chair.w / 2 - w * 0.23,
    y: railTop - 25 * scale,
    w,
    h: CHAIR_BLANKET.height * scale,
  };

  return (
    <g
      data-season-prop='winter-blanket'
      className='gl-season-in'
      pointerEvents='none'
    >
      <defs>
        <clipPath id={foldId}>
          <path
            d={CHAIR_BLANKET.foldOpening}
            transform={`translate(${art.x} ${art.y}) scale(${scale})`}
          />
        </clipPath>
      </defs>
      <ImagePart part={art} />
      <g data-blanket-rail='' clipPath={`url(#${foldId})`}>
        <ImagePart part={chair} />
      </g>
    </g>
  );
};

/**
 * 창밖 그림 — 계절·시간대가 바뀌면 새 그림이 옛 그림 위로 서서히 겹쳐 나타난다(HJ 12/8 "전환 자연스럽게").
 * 옛 그림을 state 로 잠깐 들고 있다가, 새 그림이 다 나타나면(animationend) 치운다.
 */
const CrossfadeWindow = ({
  src,
  view,
  walnut,
  animateSeaClouds,
  season,
}: {
  src: string;
  view: Pick<ScenePart, 'x' | 'y' | 'w' | 'h'>;
  walnut: boolean;
  animateSeaClouds: boolean;
  season?: BackgroundSeason;
}) => {
  const [layers, setLayers] = useState<string[]>([src]);
  const mobile = useContext(RoomMedia) === 'mobile';
  useEffect(() => {
    let active = true;
    const image = new Image();
    const source = animateSeaClouds && isSeaBackground(src) && !isRepaintedSeaBackground(src)
      ? SEA_CLOUD_SKY
      : src;
    const displaySrc = mobile ? mobileRoomImage(source) : source;
    image.src = displaySrc;

    // Leave the last painting visible until the next one can actually be drawn.
    const ready = image.decode().catch((error: unknown) => {
      if (!active || displaySrc === source) throw error;
      image.src = source;
      return image.decode();
    });
    void ready.then(() => {
      if (active) {
        setLayers((current) => {
          const previous = current.at(-1)!;
          return previous === src ? current : [previous, src];
        });
      }
    }, () => {});
    return () => { active = false; };
  }, [src, animateSeaClouds, mobile]);
  return (
    <>
      {layers.map((layer, i) => {
        const sea = isSeaBackground(layer);
        const repaintedSea = isRepaintedSeaBackground(layer);
        const coastal = isCoastalBackground(layer);
        const city = isCityBackground(layer);
        const layeredSea = sea && animateSeaClouds;
        // 오른쪽 구름을 살리고 가까운 물결을 잘라 창의 수평선을 낮춘다.
        const landscape = sea ? { ...view, h: view.h * 1.18 } : view;
        return (
          <g
            key={layer}
            className={i > 0 ? 'gl-window-in' : undefined}
            data-export-exclude={i < layers.length - 1 ? '' : undefined}
            onAnimationEnd={
              i > 0
                ? (event) => {
                    if (event.target === event.currentTarget) {
                      setLayers((current) =>
                        current.at(-1) === layer ? [layer] : current
                      );
                    }
                  }
                : undefined
            }
          >
            <ImagePart
              part={{ src: layeredSea && !repaintedSea ? SEA_CLOUD_SKY : layer, ...landscape }}
              preserve={sea ? 'xMaxYMin slice' : 'xMidYMid slice'}
            />
            {sea && !repaintedSea && season && <SeaIslandSeason season={season} />}
            {(sea || coastal) && <ImagePart part={coastal ? COAST_LIGHTHOUSE : SEA_LIGHTHOUSE} />}
            {(sea || coastal || city) && walnut && (
              <rect
                x={view.x}
                y={view.y}
                width={view.w}
                height={view.h}
                fill='#dec5a6'
                opacity={sea ? 0.1 : 0.065}
              />
            )}
          </g>
        );
      })}
    </>
  );
};



/**
 * 내 프로필 사진 액자(HJ 12/8 "프로필 이미지도 어디 걸려있음 좋겠다") — 왼쪽 빈 벽, 못에 끈으로 건 나무 액자.
 * 방 빛(색 막)보다 먼저 그려서 밤엔 같이 어두워진다.
 */
const WALL_PHOTO = {
  x: 13,
  y: 428,
  w: 44,
  h: 44,
  frame: 3.2,
  mat: 3.5,
} as const;

const WallPhoto = ({ src }: { src: string }) => {
  const { x, y, w, h, frame, mat } = WALL_PHOTO;
  const nail = { x: x + w / 2, y: y - 12 };
  const inner = {
    x: x + frame + mat,
    y: y + frame + mat,
    w: w - 2 * (frame + mat),
    h: h - 2 * (frame + mat),
  };
  return (
    <g data-layer='wall-photo' pointerEvents='none'>
      <defs>
        <clipPath id='gl-wall-photo-clip'>
          <rect x={inner.x} y={inner.y} width={inner.w} height={inner.h} />
        </clipPath>
      </defs>
      <path
        d={`M${x + 8} ${y + 1} L${nail.x} ${nail.y} L${x + w - 8} ${y + 1}`}
        fill='none'
        stroke='#8a7660'
        strokeWidth={0.6}
      />
      <circle cx={nail.x} cy={nail.y} r={1.2} fill='#b8a58c' />
      {/* 벽에 떨어지는 그림자 */}
      <rect
        x={x + 1.5}
        y={y + 2.5}
        width={w}
        height={h}
        rx={1}
        fill='#2c3e55'
        opacity={0.18}
      />
      <rect x={x} y={y} width={w} height={h} rx={1} fill='#c9a77c' />
      <rect
        x={x + frame}
        y={y + frame}
        width={w - 2 * frame}
        height={h - 2 * frame}
        fill='#fbf7ef'
      />
      <image
        href={src}
        x={inner.x}
        y={inner.y}
        width={inner.w}
        height={inner.h}
        preserveAspectRatio='xMidYMid slice'
        clipPath='url(#gl-wall-photo-clip)'
      />
      <rect
        x={inner.x}
        y={inner.y}
        width={inner.w}
        height={inner.h}
        fill='none'
        stroke='#000'
        strokeOpacity={0.08}
        strokeWidth={0.5}
      />
      {/* 유리 반사 */}
      <path
        d={`M${x + frame} ${y + frame + 10} L${x + frame + 12} ${y + frame} H${x + frame + 18} L${x + frame} ${y + frame + 17} Z`}
        fill='#fff'
        opacity={0.18}
      />
    </g>
  );
};

const ShelfProfilePhoto = ({ src, cx, bottom, walnut }: {
  src: string;
  cx: number;
  bottom: number;
  walnut: boolean;
}) => {
  const clipId = useId();
  const { w, h } = SHELF_PROFILE_FRAME;
  const x = cx - w / 2;
  const y = bottom - h - 0.45;
  return (
    <g data-layer='shelf-profile-photo' pointerEvents='none'>
      <defs>
        <clipPath id={clipId}>
          <rect x={x + 3.1} y={y + 3.3} width={w - 6.2} height={h - 7.2} rx={0.25} />
        </clipPath>
      </defs>
      <ellipse cx={cx + 0.7} cy={bottom - 0.2} rx={w * 0.57} ry={1.7} fill='url(#gl-contact-shelf)' />
      <rect x={x} y={y} width={w} height={h} rx={0.95} fill={walnut ? '#8e6747' : '#bb8f63'} />
      <rect x={x + 0.6} y={y + 0.6} width={w - 1.2} height={h - 1.35} rx={0.55}
        fill='none' stroke={walnut ? '#cfab80' : '#ead2ad'} strokeWidth={0.65} />
      <rect x={x + 1.8} y={y + 1.9} width={w - 3.6} height={h - 4} rx={0.4} fill='#f7eedc' />
      <image href={src} x={x + 3.1} y={y + 3.3} width={w - 6.2} height={h - 7.2}
        preserveAspectRatio='xMidYMid slice' clipPath={`url(#${clipId})`} />
    </g>
  );
};

/**
 * 벽걸이 CD 플레이어(HJ 12/8 "프로필을 이렇게 해서 재생되는 것처럼") — 하얀 사각 본체에
 * 투명 덮개, 그 안에서 프로필 사진이 CD 라벨이 되어 천천히 돈다. 아래로 전원 줄이 늘어진다.
 * 움직임 줄이기 설정이면 멈춰 있다. 이미지 저장·영상엔 멈춘 한 장면으로 남는다.
 */
const WALL_CD = { x: 12, y: 424, size: 46 } as const;

const WallCd = ({ src }: { src: string }) => {
  const { x, y, size } = WALL_CD;
  const cx = x + size / 2;
  const cy = y + size / 2;
  const disc = size * 0.4;
  const label = disc * 0.62;
  return (
    <g data-layer='wall-cd' data-cd-placement='wall' pointerEvents='none'>
      <style>{`
        @keyframes gl-cd-spin { to { transform: rotate(360deg) } }
        .gl-cd-disc { transform-box: fill-box; transform-origin: center; animation: gl-cd-spin 7s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .gl-cd-disc { animation: none; } }
      `}</style>
      <defs>
        <clipPath id='gl-wall-cd-label'>
          <circle cx={cx} cy={cy} r={label} />
        </clipPath>
        <radialGradient id='gl-cd-shine'>
          <stop offset='0.57' stopColor='#d8dee2' />
          <stop offset='0.74' stopColor='#e7dfcf' />
          <stop offset='0.85' stopColor='#b8c5d4' />
          <stop offset='0.93' stopColor='#dbd1dc' />
          <stop offset='1' stopColor='#d6d9da' />
        </radialGradient>
        <filter id='gl-cd-wall-shadow' colorInterpolationFilters='sRGB'>
          <feDropShadow dx={1.1} dy={1.7} stdDeviation={1.45} floodColor='#3c2e23' floodOpacity={0.33} />
        </filter>
      </defs>
      <g data-cd-power-cable>
        <line
          x1={cx + 0.4}
          x2={cx + 0.4}
          y1={y + size}
          y2={y + size + 120}
          stroke='#40372f'
          strokeOpacity={0.24}
          strokeWidth={1.4}
        />
        <line
          x1={cx}
          x2={cx}
          y1={y + size - 0.5}
          y2={y + size + 120}
          stroke='#d4c9bc'
          strokeWidth={1.15}
        />
        {[24, 108].map((offset) => (
          <rect
            key={offset}
            x={cx - 1.35}
            y={y + size + offset}
            width={2.7}
            height={1.3}
            rx={0.45}
            fill='#b6a58e'
            stroke='#e8ddc9'
            strokeWidth={0.24}
          />
        ))}
      </g>
      <rect x={x + 0.35} y={y + 0.5} width={size - 0.7} height={size - 0.7} rx={4} fill='#b6aa98' filter='url(#gl-cd-wall-shadow)' />
      <ImagePart
        part={{
          src: '/images/library-preview/props/wall-cd-body-v1.webp',
          x,
          y,
          w: size,
          h: size,
        }}
      />
      {/* 돌아가는 CD: 무지개빛 판 + 가운데 프로필 라벨 */}
      <g className='gl-cd-disc'>
        <circle cx={cx} cy={cy} r={disc} fill='url(#gl-cd-shine)' />
        {[0.7, 0.81, 0.91, 0.96].map((radius) => (
          <circle key={radius} cx={cx} cy={cy} r={disc * radius} fill='none' stroke='#faf4e9' strokeOpacity={0.36} strokeWidth={0.22} />
        ))}
        <path d={`M${cx + disc * 0.1} ${cy + disc * 0.94}A${disc * 0.95} ${disc * 0.95} 0 0 0 ${cx + disc * 0.88} ${cy + disc * 0.36}`} fill='none' stroke='#fff1ca' strokeOpacity={0.51} strokeWidth={0.65} strokeLinecap='round' />

        <image
          href={src}
          x={cx - label}
          y={cy - label}
          width={label * 2}
          height={label * 2}
          preserveAspectRatio='xMidYMid slice'
          clipPath='url(#gl-wall-cd-label)'
        />
        <circle
          cx={cx}
          cy={cy}
          r={label}
          fill='none'
          stroke='#fff'
          strokeOpacity={0.6}
          strokeWidth={0.5}
        />
      </g>
      {/* 투명 덮개 반사 */}
      <path
        d={`M${cx - disc * 0.75} ${cy - disc * 0.2} A${disc} ${disc} 0 0 1 ${cx - disc * 0.1} ${cy - disc * 0.78}`}
        fill='none'
        stroke='#fff'
        strokeOpacity={0.48}
        strokeWidth={0.8}
        strokeLinecap='round'
      />
    </g>
  );
};

/**
 * 전자책 리더(HJ 12/8 읽는 방식 C안) — 책상 위 작은 거치대에 세운 리더. 사람 머리에 가리지 않게
 * 오른쪽 어깨 쪽으로 비켜 둔다.
 */
const EReader = () => {
  const deskTop = 605;
  const w = 33;
  const h = 46;
  const cx = 296;
  const x = cx - w / 2;
  const y = deskTop - h;
  return (
    <g data-prop='ereader' pointerEvents='none'>
      <ellipse
        cx={cx}
        cy={deskTop - 0.4}
        rx={17}
        ry={1.6}
        fill='#5a4632'
        opacity={0.22}
      />
      <ImagePart
        part={{
          src: EREADER_ART,
          x,
          y,
          w,
          h,
        }}
      />
    </g>
  );
};

/**
 * 접촉 그림자 — 물건이 바닥·책상·벽에 닿는 자리에 흐린 타원.
 * 바닥(floor)·책상(desk)·벽(wall)마다 색이 다른 그라디언트를 쓴다(나무 책상은 갈색, 바닥은 푸른 회색).
 */
const ContactShadow = ({
  part,
  surface,
  sunlight = 0,
}: {
  part: SceneAnchor | undefined;
  surface: ShadowSurface;
  sunlight?: number;
}) => {
  if (!part || part.shadow?.surface !== surface) return null;
  const fill = `url(#gl-contact-${surface})`;
  return (
    <>
      {part.shadow.contacts.map(([dx, dy, rx, ry, opacity], i) => {
        const x = part.x + part.w / 2 + dx;
        const y = part.y + part.h + dy;
        return (
          <g key={i} aria-hidden='true' pointerEvents='none'>
            {sunlight > 0 && (
              <ellipse
                data-sun-shadow-for={part.id}
                cx={x + Math.min(10, rx * 0.36)}
                cy={y + Math.min(2.5, ry * 0.68)}
                rx={rx * 1.13}
                ry={ry * 0.83}
                transform={`rotate(9 ${x} ${y})`}
                fill={fill}
                opacity={sunlight * (0.18 + opacity * 0.3)}
              />
            )}
            <ellipse
              data-shadow-for={part.id}
              cx={x}
              cy={y}
              rx={rx}
              ry={ry}
              fill={fill}
              opacity={opacity}
            />
          </g>
        );
      })}
    </>
  );
};

type CatFrame = {
  key: string;
  part: ReturnType<typeof placeProp>;
  appearance: CatAppearance;
  visiting: boolean;
};

const SceneCat = ({
  frame,
  animation,
  onSelect,
  interactive,
  onLeave,
  floorRef,
  expanded,
}: {
  frame: CatFrame;
  animation?: 'enter' | 'leave';
  onSelect?: (opener: SVGGElement) => void;
  interactive: boolean;
  onLeave: () => void;
  floorRef?: (node: SVGGElement | null) => void;
  expanded: boolean;
}) => {
  const { part, appearance, visiting } = frame;
  const coatFilter = appearance === 'mackerel';
  const evidence = TASTE_EVIDENCE['cat-visit'];
  const [heart, setHeart] = useState(0);
  useEffect(() => {
    if (!heart) return;
    const timer = window.setTimeout(() => setHeart(0), 950);
    return () => window.clearTimeout(timer);
  }, [heart]);
  const select = (opener: SVGGElement) => {
    setHeart((previous) => previous + 1);
    onSelect?.(opener);
  };
  return (
    <g
      ref={visiting ? undefined : floorRef}
      data-prop='cat'
      data-cat-appearance={appearance}
      data-cat-transition={animation}
      data-cat-placement={visiting ? 'window' : 'floor'}
      data-taste-action={onSelect ? '' : undefined}
      role={interactive ? 'button' : undefined}
      aria-label={onSelect ? evidence.title : interactive ? '고양이에게 인사하기' : undefined}
      aria-expanded={onSelect ? expanded : undefined}
      aria-controls={onSelect && expanded ? evidence.panelId : undefined}
      tabIndex={interactive ? 0 : undefined}
      className={
        interactive ? 'group/taste cursor-pointer outline-hidden' : undefined
      }
      onClick={interactive ? (event) => select(event.currentTarget) : undefined}
      onKeyDown={
        interactive
          ? (event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              select(event.currentTarget);
            }
          : undefined
      }
    >
      <g
        key={frame.key}
        className={animation && `gl-cat-${animation}`}
        onAnimationEnd={(event) => {
          if (
            event.target === event.currentTarget &&
            event.animationName === 'gl-cat-out'
          ) {
            onLeave();
          }
        }}
      >
        {interactive && (
          <rect
            x={part.x - 2}
            y={part.y - 2}
            width={part.w + 4}
            height={part.h + 4}
            rx={3}
            fill='transparent'
            pointerEvents='all'
            data-cat-hitbox=''
            className='stroke-transparent stroke-1 group-focus-visible/taste:stroke-current'
          />
        )}
        {coatFilter && (
          <defs>
            <filter id='gl-cat-coat' colorInterpolationFilters='sRGB'>
              <feColorMatrix type='saturate' values='0.15' />
              <feComponentTransfer>
                <feFuncR type='linear' slope={0.85} intercept={0.025} />
                <feFuncG type='linear' slope={0.83} intercept={0.025} />
                <feFuncB type='linear' slope={0.84} intercept={0.025} />
              </feComponentTransfer>
            </filter>
          </defs>
        )}
        <g clipPath={visiting ? undefined : 'url(#gl-room-floor)'}>
          <ContactShadow part={part} surface={visiting ? 'desk' : 'floor'} />
        </g>
        <g filter={coatFilter ? 'url(#gl-cat-coat)' : undefined}>
          <ImagePart part={part} flip={part.flip} preserve='xMidYMax meet' />
        </g>
        {heart > 0 && (
          <g
            key={heart}
            data-cat-heart=''
            aria-hidden='true'
            pointerEvents='none'
            transform={`translate(${part.x + part.w * (part.flip ? 0.62 : 0.38)} ${part.y - 4})`}
          >
            <path
              className='gl-cat-heart'
              d='M0 4C-2 2-5 0-5-3A2.8 2.8 0 0 1 0-4.5 2.8 2.8 0 0 1 5-3C5 0 2 2 0 4Z'
              fill='#ee7996'
              stroke='#fff1ed'
              strokeWidth={0.7}
            />
          </g>
        )}
      </g>
    </g>
  );
};

const Volume = memo(function Volume({
  slot,
  delay,
  inserting,
  onShelf = false,
  offset = 0,
}: {
  offset?: number;
  slot: ShelfSlot;
  delay?: number;
  inserting?: boolean;
  onShelf?: boolean;
  walnut: boolean;
}) {
  const { book } = slot;
  const sources = shelfBookArt(book);
  const masked = book.is_masked === true;
  const locked = masked || book.is_public === false;
  const interactive = !masked && book.detail;
  const art = !masked && (
    <BookArt key={JSON.stringify(sources)} slot={slot} sources={sources} onShelf={onShelf} />
  );
  return (
    <g
      className={delay !== undefined ? 'gl-book-fresh' : undefined}
      data-arrival-delay={delay}
      data-arrival-box={delay !== undefined ? [slot.x, slot.y, slot.w, slot.h].join(' ') : undefined}
      data-book={slot.book.demo ? 'demo' : 'real'}
      data-book-id={interactive ? book.id : undefined}
      data-masked-book={masked || undefined}
      role={masked ? 'img' : undefined}
      aria-label={masked ? PRIVATE_BOOK_TITLE : undefined}
      data-book-inserting={inserting || undefined}
      style={{
        cursor: interactive ? 'pointer' : undefined,
        pointerEvents: interactive ? 'visiblePainted' : undefined,
        animationDelay: delay !== undefined ? `${delay}ms` : undefined,
      }}
    >
      <title>
        {masked ? PRIVATE_BOOK_TITLE : locked ? `${book.title} · 나만 보기` : slot.book.demo ? `예시 책 · ${slot.book.title}` : slot.book.title}
      </title>
      {(masked || slot.book.kind === 'spine') && (
        <rect data-shelf-book-face='' x={slot.x} y={slot.y} width={slot.w} height={slot.h} fill={slot.book.color} />
      )}
      {onShelf && (
        <ellipse
          aria-hidden='true'
          data-book-shelf-contact=''
          cx={slot.x + slot.w / 2}
          cy={slot.y + slot.h + (book.kind === 'cover' ? 0.55 : 0.22)}
          rx={slot.w * 0.5 + (book.kind === 'cover' ? 0.9 : 0)}
          ry={book.kind === 'cover' ? 1.7 : 1.15}
          fill='url(#gl-book-shelf-contact)'
          opacity={inserting ? 0 : 1}
          pointerEvents='none'
        />
      )}
      {art && onShelf && !inserting && outsideInitialShelf(slot.x, slot.w, offset)
        ? <EdgeBookArt slot={slot}>{art}</EdgeBookArt>
        : art}
      {slot.book.kind === 'spine' && (
        <SpineLighting x={slot.x} y={slot.y} w={slot.w} h={slot.h} />
      )}
      {locked && (
        <PrivateBookLock
          masked={masked}
          x={slot.x} y={slot.y} width={slot.w} height={slot.h}
        />
      )}
    </g>
  );
}, (previous, next) =>
  previous.walnut === next.walnut &&
  previous.delay === next.delay &&
  previous.inserting === next.inserting &&
  previous.offset === next.offset &&
  previous.onShelf === next.onShelf &&
  previous.slot.book === next.slot.book &&
  previous.slot.x === next.slot.x &&
  previous.slot.y === next.slot.y &&
  previous.slot.w === next.slot.w &&
  previous.slot.h === next.slot.h
);

const ShelfCategoryBookend = ({
  slot,
  bottom,
}: {
  slot: ShelfSlot;
  bottom: number;
}) => {
  const divider = slot.categoryDivider;
  if (!divider) return null;
  const { label, count } = divider;
  const size = SHELF_CATEGORY_DIVIDER_SIZE;
  const x = slot.x - size - SHELF_CATEGORY_DIVIDER_GAP;
  const y = bottom - size;
  const lines = label === '소설/시/희곡' ? ['소설/시/', '희곡'] : [label];
  return (
    <g
      role='img'
      aria-label={`${label} ${count}권`}
      data-category-bookend={label}
      pointerEvents='none'
    >
      <rect
        x={x + 0.7}
        y={y + 0.6}
        width={size}
        height={size}
        fill='#161d36'
        opacity={0.2}
      />
      <rect x={x} y={y} width={size} height={size} fill='var(--primary)' />
      <text
        x={x + 2.2}
        y={bottom - 9 - (lines.length - 1) * 4.8}
        fill='var(--primary-foreground)'
        fontSize={4.2}
        fontWeight={700}
      >
        {lines.map((line, i) => (
          <tspan key={line} x={x + 2.2} dy={i ? 4.8 : 0}>
            {line}
          </tspan>
        ))}
      </text>
      <text
        x={x + 2.2}
        y={bottom - 3.4}
        fill='var(--primary-foreground)'
        fontSize={4}
        opacity={0.84}
      >
        {count}권
      </text>
    </g>
  );
};

const ShelfCategoryLabels = ({ row }: { row: ShelfRow }) => {
  const labels = row.slots.flatMap(({ x, categoryLabel }) =>
    categoryLabel ? [{ ...categoryLabel, x }] : []
  );
  if (!labels.length) return null;

  const gap = 2;
  const maxWidth = (row.r - row.l - gap * (labels.length - 1)) / labels.length;
  const tags = labels.map(({ label, count, x }) => {
    const caption = `${label} · ${count}권`;
    const textWidth = Array.from(caption).reduce(
      (width, character) => width + (/[가-힣]/u.test(character) ? 5.6 : 3.1),
      0
    );
    return { label, count, x, caption, textWidth, width: Math.min(maxWidth, textWidth + 5) };
  });
  let remaining = tags.reduce((width, tag) => width + tag.width, gap * (tags.length - 1));
  let left = row.l;
  const positioned = [];
  for (const tag of tags) {
    const x = Math.min(Math.max(tag.x, left), row.r - remaining);
    remaining -= tag.width + gap;
    left = x + tag.width + gap;
    positioned.push({ ...tag, x });
  }
  return (
    <g pointerEvents='none'>
      {positioned.map(({ label, count, x, caption, textWidth, width }) => (
        <g key={label} role='img' aria-label={`${label} ${count}권`} data-category-shelf-label={label}>
          <rect x={x} y={row.b + 0.5} width={width} height={7.5} rx={1.3} fill='var(--primary)' />
          <text
            x={x + 2.5}
            y={row.b + 6}
            fontSize={5.6}
            fontWeight={600}
            fill='var(--primary-foreground)'
            textLength={textWidth > width - 5 ? width - 5 : undefined}
            lengthAdjust='spacingAndGlyphs'
          >
            {caption}
          </text>
        </g>
      ))}
    </g>
  );
};

const Volumes = ({
  offset,
  row: allocated,
  visibleBookIds,
  arrivals,
  insertingBookId,
  walnut,
}: {
  offset?: number;
  row: ShelfRow;
  visibleBookIds?: ReadonlySet<string>;
  arrivals?: ReadonlyMap<string, number>;
  insertingBookId?: string;
  walnut: boolean;
}) => {
  // 여백·책갈피·소품을 포함한 좌표 계산이 끝난 뒤 마지막에만 거른다.
  const row = visibleBookIds
    ? { ...allocated, slots: allocated.slots.filter(({ book }) => visibleBookIds.has(book.id)) }
    : allocated;
  if (!row.slots.length) return null;
  const landingSlot = row.slots.find(({ book }) => book.id === insertingBookId);
  const glowRadius = landingSlot
    ? Math.min(landingSlot.w / 2 + 3, (row.r - row.l) / 2)
    : 0;
  const glowCenter = landingSlot ? landingSlot.x + landingSlot.w / 2 : 0;
  const gap = row.bookGap;
  const bookGroups = gap
    ? [row.slots.filter(({ x }) => x < gap.l), row.slots.filter(({ x }) => x >= gap.r)]
    : [row.slots];
  return (
    <g data-shelf={row.label}>
      {landingSlot && (
        <ellipse
          aria-hidden='true'
          data-shelf-landing-glow=''
          cx={
            landingSlot.x < row.l || landingSlot.x + landingSlot.w > row.r
              ? glowCenter
              : Math.max(row.l + glowRadius, Math.min(row.r - glowRadius, glowCenter))
          }
          cy={row.b - 3}
          rx={glowRadius}
          ry={3}
          fill='url(#gl-shelf-landing-glow)'
          opacity={0}
          pointerEvents='none'
        />
      )}
      {/* 선반 바닥에 닿는 빛 띠 */}
      <rect
        x={row.l}
        y={row.b - 0.8}
        width={row.r - row.l}
        height={0.8}
        fill={walnut ? '#a97940' : '#3c6180'}
        opacity={0.2}
      />
      {row.slots.map((slot) => (
        <Fragment key={slot.book.id}>
          {slot.categoryDivider && (
            <ShelfCategoryBookend slot={slot} bottom={row.b} />
          )}
          <Volume
            offset={offset}
            slot={slot}
            walnut={walnut}
            delay={arrivals?.get(slot.book.id)}
            inserting={slot.book.id === insertingBookId}
            onShelf
          />
        </Fragment>
      ))}
      {/* 책 밑동 그늘 — 선반 바닥에 닿는 곳이 가장 어둡다 */}
      {bookGroups.map((slots) => {
        const first = slots[0];
        const last = slots.at(-1);
        if (!first || !last) return null;
        return (
          <rect
            key={first.book.id}
            x={first.x - 0.3}
            y={row.b - 4.5}
            width={last.x + last.w - first.x + 0.8}
            height={4.5}
            fill='url(#gl-book-foot)'
            pointerEvents='none'
          />
        );
      })}
      <ShelfCategoryLabels row={row} />
    </g>
  );
};

/**
 * 빈 칸 소품(HJ, 2026-12-07) — 책이 없는 칸에 화분·항아리를 번갈아 놓는다.
 * 벽에 거는 세로 액자는 칸 안에 문짝처럼 서 보여서, 고양이는 바닥 고양이와 두 마리로 보여서 뺐다(HJ, 2026-12-07).
 * 책이 적은 서재는 빈 칸이 대부분이라 쓸쓸해 보였다. 소품이 있으면 "덜 찬 책장"이 아니라 "꾸민 책장"이 된다.
 * 기본 구도의 빈 칸에는 방에 쓰는 소품 그림을 줄여 재사용한다.
 * 칸 순서로 소품을 정해서 새로고침해도 같은 자리에 같은 소품이 있다.
 */
const SHELF_DECOR = [
  { id: 'plant', ratio: 0.86, aspect: 69 / 162, at: 0.5 },
  { id: 'vase', ratio: 0.62, aspect: 30 / 41, at: 0.38 },
] as const;

const ShelfDecor = ({ row, index }: { row: ShelfFrame; index: number }) => {
  const decor = SHELF_DECOR[index % SHELF_DECOR.length];
  const part = sceneAssets.props.find((prop) => prop.id === decor.id);
  if (!part) return null;
  const h = (row.b - row.t) * decor.ratio;
  const w = h * decor.aspect;
  const x = row.l + (row.r - row.l) * decor.at - w / 2;
  // 항아리는 투명 가장자리가 있고 바닥이 작아서 선반 앞쪽에 닿게 맞춘다.
  const isVase = decor.id === 'vase';
  const bottom = row.b + (isVase ? 1.25 : 0);
  return (
    <g data-decor={decor.id}>
      <ellipse
        cx={x + w / 2}
        cy={bottom - 0.3}
        rx={w * (isVase ? 0.39 : 0.55)}
        ry={1.4}
        fill='url(#gl-contact-wall)'
      />
      {isVase && (
        <ellipse
          cx={x + w / 2}
          cy={bottom - 0.4}
          rx={w * 0.24}
          ry={0.65}
          fill='#3d3029'
          opacity={0.24}
        />
      )}
      <ImagePart part={{ src: part.src, x, y: bottom - h, w, h }} />
    </g>
  );
};

const TASTE_BOOK_GAP = 4;
// 이 높이보다 아래쪽인 선반은 책상 위 물건이 앞을 가리기 쉽다.
const DESK_HIDES_BELOW = 540;

type SignatureArt =
  (typeof ROOM_SIGNATURE_PROPS)[keyof typeof ROOM_SIGNATURE_PROPS];

const deskSignature: Partial<Record<RoomPersonality, SignatureArt>> = {
  'mind-map': ROOM_SIGNATURE_PROPS.stones,
  habit: ROOM_SIGNATURE_PROPS.timer,
  style: ROOM_SIGNATURE_PROPS.ink,
  'work-skills': ROOM_SIGNATURE_PROPS.documentTray,
  kindness: ROOM_SIGNATURE_PROPS.letters,
};

type TasteSpot = { cx: number; bottom: number; size: number; rowIndex: number };
const GLOBE_HEIGHT = TASTE_GLOBE.heightMm * SHELF_UNIT;
const GLOBE_WIDTH = GLOBE_HEIGHT * TASTE_GLOBE.aspect;
const LAPTOP_WIDTH = TASTE_LAPTOP.widthMm * SHELF_UNIT;
const LAPTOP_HEIGHT = LAPTOP_WIDTH / TASTE_LAPTOP.aspect;

type PropShelfSpot = {
  rowIndex: number;
  cx: number;
  bottom: number;
  ledgeRight?: number;
};

const propShelfSpot = (
  rows: ShelfRow[],
  ledges: boolean,
  width: number,
  height: number,
  reservedRows: (number | undefined)[]
): PropShelfSpot | null => {
  let lowerSpot: PropShelfSpot | null = null;
  for (const [rowIndex, row] of rows.entries()) {
    if (reservedRows.includes(rowIndex) || row.b - row.t < height + 3) continue;
    const last = row.slots.at(-1);
    const start = last ? slotEnd(last) : row.l;
    const gap = row.r - start;
    if (gap < width + 6) continue;
    const spot = { rowIndex, cx: start + gap / 2, bottom: row.b };
    if (ledges || row.b <= DESK_HIDES_BELOW) return spot;
    lowerSpot ??= spot;
  }
  return lowerSpot;
};

const extendLedge = (row: ShelfRow, width: number): PropShelfSpot => {
  const last = row.slots.at(-1);
  const start = last ? slotEnd(last) : row.l;
  const cx = start + 4 + width / 2;
  return { rowIndex: 0, cx, bottom: row.b, ledgeRight: cx + width / 2 + 3 };
};

const EmptyShelfDecor = ({
  rows,
  placements = [],
  delays,
  fillEmptyShelves = true,
  reservedRows = [],
  onTasteClick,
  expandedTaste,
}: {
  rows: ShelfRow[];
  placements?: ShelfTastePlacement[];
  delays?: ReadonlyMap<string, number>;
  onTasteClick?: LibrarySceneProps['onTasteClick'];
  expandedTaste?: LibrarySceneProps['expandedTaste'];
  fillEmptyShelves?: boolean;
  reservedRows?: (number | undefined)[];
}) => {
  const tasteRows = new Set(placements.map((spot) => spot.rowIndex));
  for (const row of reservedRows) {
    if (row !== undefined) tasteRows.add(row);
  }
  return (
    <g data-layer='shelf-decor'>
      {fillEmptyShelves &&
        rows.map((row, i) =>
          row.slots.length === 0 && !tasteRows.has(i) ? (
            <ShelfDecor key={`${row.label}-${i}`} row={row} index={i} />
          ) : null
        )}
      {placements.map(({ id, cx, bottom, size }) => (
        <TasteProp
          key={id}
          id={id}
          delay={delays?.get(id)}
          cx={cx}
          bottom={bottom}
          size={size}
          shelfContact
          onSelect={onTasteClick}
          expanded={expandedTaste === id}
        />
      ))}
    </g>
  );
};

/**
 * 책장 칸 안쪽 그늘 — 위 판 아래, 양옆 모서리, 안쪽 바닥.
 * 칸 그림이 평평한 파랑이라 책이 벽에 붙은 스티커처럼 보였다(HJ, 2026-12-07).
 * 책 위에 그려서 위 칸 판 그늘이 키 큰 책 윗부분에도 진다.
 */
const CompartmentShade = ({ row }: { row: ShelfFrame }) => {
  const height = row.b - row.t;
  const top = Math.min(20, height * 0.4);
  const side = Math.min(8, (row.r - row.l) * 0.07);
  return (
    <g data-shade={row.label} pointerEvents='none'>
      <rect
        x={row.l}
        y={row.t}
        width={row.r - row.l}
        height={top}
        fill='url(#gl-shade-top)'
      />
      <rect
        x={row.l}
        y={row.t}
        width={side}
        height={height}
        fill='url(#gl-shade-left)'
      />
      <rect
        x={row.r - side}
        y={row.t}
        width={side}
        height={height}
        fill='url(#gl-shade-right)'
      />
    </g>
  );
};

const Ledge = ({ row, right = row.r }: { row: ShelfRow; right?: number }) => {
  const l = row.l - 3;
  const r = right + 3;
  const height = 5.5;
  return (
    <>
      <rect
        x={l}
        y={row.b + height}
        width={r - l}
        height={2.2}
        fill='#244860'
        opacity={0.2}
      />
      <ImagePart
        part={{ ...sceneAssets.plank, x: l, y: row.b, w: r - l, h: height }}
      />
    </>
  );
};

const ShadowDefs = ({ roomStyle }: { roomStyle: RoomStyle }) => {
  const desk = sceneAssets.props.find((part) => part.id === 'desk')!;
  const x = (fraction: number) => desk.x + desk.w * fraction;
  const top = desk.y + 1;
  const front = deskFrontY(desk);
  const walnut = roomStyle === 'brown';
  const floorShade = walnut ? '#362719' : '#222e43';
  const shelfShade = walnut ? '#2a1b12' : '#0f2236';
  return (
    <defs>
      <radialGradient id='gl-contact-desk'>
        <stop stopColor='#735746' stopOpacity={0.54} />
        <stop offset='1' stopColor='#735746' stopOpacity={0} />
      </radialGradient>
      <radialGradient id='gl-contact-floor' fx='.45' fy='.39'>
        <stop stopColor={floorShade} stopOpacity={0.68} />
        <stop offset='.44' stopColor={floorShade} stopOpacity={0.39} />
        <stop offset='1' stopColor={floorShade} stopOpacity={0} />
      </radialGradient>
      <radialGradient id='gl-chair-rug-contact' fx='.46' fy='.39'>
        <stop stopColor={floorShade} stopOpacity={0.59} />
        <stop offset='.48' stopColor={floorShade} stopOpacity={0.32} />
        <stop offset='1' stopColor={floorShade} stopOpacity={0} />
      </radialGradient>
      <radialGradient id='gl-book-shelf-contact' fy='.37'>
        <stop stopColor={shelfShade} stopOpacity={0.42} />
        <stop offset='.65' stopColor={shelfShade} stopOpacity={0.14} />
        <stop offset='1' stopColor={shelfShade} stopOpacity={0} />
      </radialGradient>
      <linearGradient id='gl-cover-cast'>
        <stop stopColor={shelfShade} stopOpacity={0.24} />
        <stop offset='1' stopColor={shelfShade} stopOpacity={0} />
      </linearGradient>
      <linearGradient id='gl-cover-edge'>
        <stop stopColor={shelfShade} stopOpacity={0} />
        <stop offset='1' stopColor={shelfShade} stopOpacity={0.21} />
      </linearGradient>
      <linearGradient id='gl-cover-foot' x2='0' y2='1'>
        <stop stopColor={shelfShade} stopOpacity={0} />
        <stop offset='1' stopColor={shelfShade} stopOpacity={0.24} />
      </linearGradient>
      <radialGradient id='gl-contact-wall'>
        <stop stopColor='#726570' stopOpacity={0.35} />
        <stop offset='1' stopColor='#726570' stopOpacity={0} />
      </radialGradient>
      <radialGradient id='gl-contact-shelf' fy='.35'>
        <stop stopColor={shelfShade} stopOpacity={0.76} />
        <stop offset='.52' stopColor={shelfShade} stopOpacity={0.36} />
        <stop offset='1' stopColor={shelfShade} stopOpacity={0} />
      </radialGradient>
      {/* 책상 윗면 — 책상 위 그림자가 책상 밖으로 번지지 않게 자른다 */}
      <clipPath id='gl-desk-surface'>
        <path
          d={`M${x(0.06)} ${top}H${x(0.94)}L${x(0.99)} ${front}H${x(0.005)}Z`}
        />
      </clipPath>
      {/* 책장 칸 안쪽 그늘(CompartmentShade) */}
      <linearGradient id='gl-shade-top' x1='0' y1='0' x2='0' y2='1'>
        <stop stopColor={shelfShade} stopOpacity={walnut ? 0.33 : 0.55} />
        <stop offset='0.35' stopColor={shelfShade} stopOpacity={0.22} />
        <stop offset='1' stopColor={shelfShade} stopOpacity={0} />
      </linearGradient>
      <linearGradient id='gl-shade-left' x1='0' y1='0' x2='1' y2='0'>
        <stop stopColor={shelfShade} stopOpacity={walnut ? 0.19 : 0.36} />
        <stop offset='1' stopColor={shelfShade} stopOpacity={0} />
      </linearGradient>
      <linearGradient id='gl-shade-right' x1='1' y1='0' x2='0' y2='0'>
        <stop stopColor={shelfShade} stopOpacity={walnut ? 0.16 : 0.3} />
        <stop offset='1' stopColor={shelfShade} stopOpacity={0} />
      </linearGradient>
      {/* 책 한 권의 입체감(Volume) */}
      <SpineLightingDefs />
      <linearGradient id='gl-book-cover-edge' x1='0' y1='0' x2='1' y2='0'>
        <stop stopColor='#000' stopOpacity={0.12} />
        <stop offset='0.04' stopColor='#000' stopOpacity={0} />
        <stop offset='0.93' stopColor='#000' stopOpacity={0} />
        <stop offset='1' stopColor='#000' stopOpacity={0.2} />
      </linearGradient>
      <linearGradient id='gl-book-foot' x1='0' y1='0' x2='0' y2='1'>
        <stop stopColor={shelfShade} stopOpacity={0} />
        <stop
          offset='1'
          stopColor={shelfShade}
          stopOpacity={walnut ? 0.37 : 0.44}
        />
      </linearGradient>
      <clipPath id='gl-window-panes'>
        {WINDOW_PANES.map((pane) => (
          <rect
            key={pane.x}
            x={pane.x}
            y={pane.y}
            width={pane.w}
            height={pane.h}
          />
        ))}
      </clipPath>
    </defs>
  );
};

/**
 * 양옆 확장 책장 한 쪽. 가운데 책장 그림을 그대로 쓰고 offset 만큼 옮긴다.
 * 맨 위 칸은 창 위 3칸 그림의 한쪽 끝을 잘라(viewBox) 책장 폭에 맞춰 늘린다.
 */
/**
 * 테마 색 필터(model/roomTheme 참고) — 파란 부분만 골라 다른 색으로 바꾼다.
 * color-interpolation-filters='sRGB': 기본값(linearRGB)이면 "파란 정도" 계산이 그림에서 보는 색과 어긋난다.
 */
const wingLayout = (
  side: Side,
  books: ShelfBook[],
  art: typeof walnutBookcase,
  packedRows: ShelfRow[] | undefined,
  balanceBooks: boolean,
  categoryDividers: ShelfCategoryDividers | undefined
) => {
  const cabinet = art.cabinets[side];
  const top = art.upper;
  const { x, w } = cabinet.rows[cabinet.rows.length - 1];
  const { rows, remainder } = packedRows
    ? { rows: packedRows, remainder: [] }
    : placeWingBooks(
        side, books, art, balanceBooks ? 'width' : 'pack', categoryDividers
      );
  return {
    cabinet,
    top,
    x,
    w,
    rows,
    remainder,
  };
};

const Wing = ({
  side,
  layout,
  walnut,
  decorations,
  insertingBookId,
  visibleBookIds,
  arrivals,
  drawStorage,
}: {
  side: Side;
  layout: ReturnType<typeof wingLayout>;
  walnut: boolean;
  decorations: ReturnType<typeof wingShelfDecor>;
  insertingBookId?: string;
  visibleBookIds?: ReadonlySet<string>;
  arrivals?: ReadonlyMap<string, number>;
  drawStorage: boolean;
}) => {
  const { cabinet, rows } = layout;
  return (
    <g data-wing={side} transform={`translate(${WING_OFFSETS[side]} 0)`}>
      {drawStorage && <ImagePart part={cabinet.base} />}
      <g data-wing-books>
        {rows.map((row, i) => (
          <Volumes
            offset={WING_OFFSETS[side]}
            key={i}
            visibleBookIds={visibleBookIds}
            arrivals={arrivals}
            row={row}
            walnut={walnut}
            insertingBookId={insertingBookId}
          />
        ))}
        {decorations.map(({ id, objects }) => (
          <g key={id} data-shelf-object-group={id}>
            {objects.map(({ id: objectId, bottom, contacts, part }) => (
              <g key={objectId} data-shelf-object={objectId}>
                {contacts.map(({ x, radius }) => (
                  <ellipse
                    key={x}
                    aria-hidden='true'
                    cx={x}
                    cy={bottom + 0.1}
                    rx={radius}
                    ry={0.85}
                    fill='url(#gl-contact-shelf)'
                    data-wing-prop-contact=''
                  />
                ))}
                <ImagePart part={part} />
              </g>
            ))}
          </g>
        ))}
      </g>
    </g>
  );
};

/** 방 전체 SVG 필터의 중간 합성 결과를 테마별 투명 이미지로 렌더링해 두고 강도만 바꾼다. */
const RoomSurface = ({
  room,
  softening,
  strength,
  mask,
}: {
  room: ScenePart;
  softening: string;
  strength: number;
  mask?: string;
}) => (
  <g>
    <ImagePart part={room} />
    {(strength > 0 || mask) && (
      <g opacity={mask ? 1 : strength} mask={mask}>
        <ImagePart part={{ ...room, src: softening }} />
      </g>
    )}
  </g>
);

const ROOM_FLOOR_TOP = 694;

// 무늬 경계가 소수 픽셀에 걸려도 방 밖 배경색이 비치지 않게 밑색 위에서 겹쳐 그린다.
const WALL_STRIP_WIDTH = 168;
const WALL_BLEED = 3;
const RoomBackdrop = ({
  id, room, x, width, margin, walnut,
}: {
  id: string;
  room: ScenePart;
  x: number;
  width: number;
  margin: number;
  walnut: boolean;
}) => {
  const span = { x: x - margin, width: width + 2 * margin };
  const strip = WALL_STRIP_WIDTH + WALL_BLEED;
  const tile = WALL_STRIP_WIDTH * 2;
  const floor = ROOM_FLOOR_TOP - (walnut ? 2 : 0);
  return (
    <g data-layer='room-backdrop' pointerEvents='none' aria-hidden='true'>
      <defs>
        <pattern id={`${id}-wall`} patternUnits='userSpaceOnUse' width={tile} height={SCENE_HEIGHT}>
          <g id={`${id}-strip`}>
            <svg width={strip} height={SCENE_HEIGHT} viewBox={`365 0 ${strip} ${SCENE_HEIGHT}`} overflow='hidden'>
              <ImagePart part={room} />
            </svg>
            {/* 햇살과 걸레받이가 없는 바닥에서 가로 결을 가져온다. */}
            <svg
              y={floor}
              width={strip}
              height={SCENE_HEIGHT - floor}
              viewBox='482 759 54 198'
              preserveAspectRatio='none'
              overflow='hidden'
            >
              <ImagePart part={room} />
            </svg>
          </g>
          <use href={`#${id}-strip`} transform={`translate(${tile} 0) scale(-1 1)`} />
        </pattern>
        {/* 벽의 음영, 몰딩 윗면과 앞면, 바닥에 드리운 그림자를 한 번에 잇는다. */}
        <linearGradient id={`${id}-skirting`} x1='0' y1='0' x2='0' y2='1'>
          <stop stopColor='#41220e' stopOpacity={0} />
          <stop offset='20%' stopColor='#41220e' stopOpacity={0.12} />
          <stop offset='22%' stopColor={walnut ? '#8f4f2c' : '#cdb79b'} />
          <stop offset='24%' stopColor={walnut ? '#e1a468' : '#fff1d6'} />
          <stop offset='28%' stopColor={walnut ? '#c58550' : '#f9e5c6'} />
          <stop offset='31%' stopColor={walnut ? '#a5683a' : '#e4c9a7'} />
          <stop offset='36%' stopColor={walnut ? '#bc7844' : '#f7dfbb'} />
          <stop offset='46%' stopColor={walnut ? '#b2703e' : '#f1d8b3'} />
          <stop offset='49%' stopColor={walnut ? '#784226' : '#d2bfab'} />
          <stop offset='50%' stopColor={walnut ? '#29130b' : '#233656'} stopOpacity={0.52} />
          <stop offset='58%' stopColor='#191827' stopOpacity={0.17} />
          <stop offset='100%' stopColor='#191827' stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}-blend`} gradientUnits='userSpaceOnUse' x1={x} x2={x + width}>
          <stop stopColor='white' stopOpacity={0} />
          <stop offset='16%' stopColor='white' />
          <stop offset='84%' stopColor='white' />
          <stop offset='100%' stopColor='white' stopOpacity={0} />
        </linearGradient>
        <mask id={`${id}-edges`}>
          <rect x={x} width={width} height={SCENE_HEIGHT} fill={`url(#${id}-blend)`} />
        </mask>
      </defs>
      <rect {...span} height={SCENE_HEIGHT} fill={walnut ? '#602e19' : '#f7dfbb'} />
      <rect {...span} y={floor} height={SCENE_HEIGHT - floor} fill={walnut ? '#663420' : '#708bbc'} />
      <rect {...span} height={SCENE_HEIGHT} fill={`url(#${id}-wall)`} />
      <rect {...span} y={floor - 20} height={40} fill={`url(#${id}-skirting)`} />
    </g>
  );
};

/** 벽만 좌우로 이어 그린다. 바닥의 햇살은 아래에서 한 장으로 펼친다. */
const SideWalls = ({ surface }: { surface: React.ReactNode }) => {
  const overlap = 1.2;
  return (
    <g data-layer='side-walls' clipPath='url(#gl-side-walls)'>
      <defs>
        <clipPath id='gl-side-walls'>
          <rect
            x={-PANORAMA_MARGIN.left}
            width={PANORAMA_MARGIN.left + overlap}
            height={ROOM_FLOOR_TOP + 1}
          />
          <rect
            x={SCENE_WIDTH - overlap}
            width={PANORAMA_MARGIN.right + overlap}
            height={ROOM_FLOOR_TOP + 1}
          />
        </clipPath>
      </defs>
      <g transform={`translate(${overlap} 0) scale(-1 1)`}>{surface}</g>
      <g transform={`translate(${2 * SCENE_WIDTH - overlap} 0) scale(-1 1)`}>
        {surface}
      </g>
    </g>
  );
};

/** 양끝의 테두리는 원화 비율을 유지하고, 판과 안쪽 배경만 폭에 맞춘다. */
const WideShelfArtwork = ({
  part,
  x,
  width,
  y = part.y,
  height = part.h,
  backWidth = part.w - 24,
}: {
  part: ScenePart;
  x: number;
  width: number;
  y?: number;
  height?: number;
  backWidth?: number;
}) => {
  const edge = 12;
  const pieces = [
    { x, width: edge, sourceX: part.x, sourceWidth: edge },
    {
      x: x + edge - 0.15,
      width: width - edge * 2 + 0.3,
      sourceX: part.x + edge,
      sourceWidth: backWidth,
    },
    {
      x: x + width - edge,
      width: edge,
      sourceX: part.x + part.w - edge,
      sourceWidth: edge,
    },
  ];
  return (
    <g data-layer='wide-shelf-panel' aria-hidden='true'>
      {pieces.map(({ x, width, sourceX, sourceWidth }) => (
        <svg
          key={x}
          x={x}
          y={y}
          width={width}
          height={height}
          viewBox={`${sourceX} ${part.y} ${sourceWidth} ${part.h}`}
          preserveAspectRatio='none'
          overflow='hidden'
        >
          <ImagePart part={part} />
        </svg>
      ))}
    </g>
  );
};

/** 서랍장과 하부 수납장의 맞댄 면을 같은 나뭇결로 이어 준다. */
const BookcaseBaseJoins = ({ art }: { art: typeof blueBookcase }) => (
  <g data-layer='bookcase-joins' aria-hidden='true'>
    {(['left', 'right'] as const).map((side) => {
      const { base } = art.cabinets[side];
      const left = side === 'left';
      const edge = left ? base.x : base.x + base.w;

      return (
        <svg
          key={side}
          x={edge - 1.5}
          y={base.y}
          width={3.6}
          height={base.h}
          viewBox={`${left ? base.x + 2.2 : base.x + base.w - 6} ${base.y} 3.6 ${base.h}`}
          preserveAspectRatio='none'
          overflow='hidden'
        >
          <ImagePart part={base} />
        </svg>
      );
    })}
  </g>
);

/** 책상 조명과 아바타 사이. 숫자는 화면 가운데에 맞춘다. */
export const DESK_CLOCK = { x: 208.5, y: 592.4, w: 22.5, h: 12 } as const;

/**
 * 7세그먼트 숫자 — 0~9 마다 켜지는 조각(a 위, b 오른쪽 위, c 오른쪽 아래, d 아래, e 왼쪽 아래, f 왼쪽 위, g 가운데).
 * 글꼴 파일 대신 조각을 직접 그린다. 디지털 글꼴(웹폰트)을 받으면 시계 네 글자 때문에
 * 글꼴 요청이 하나 늘고, 기기마다 글꼴이 늦게 오면 잠깐 다른 글꼴로 보인다.
 */
const SEGMENTS_ON = [
  'abcdef',
  'bc',
  'abdeg',
  'abcdg',
  'bcfg',
  'acdfg',
  'acdefg',
  'abc',
  'abcdefg',
  'abcdfg',
] as const;

const DIGIT = { w: 3, h: 5.6, t: 0.62, gap: 0.75, colon: 1.5 } as const;

const segmentRects = (x: number, y: number) => {
  const { w, h, t } = DIGIT;
  const half = h / 2;
  const edge = t * 0.55;
  const across = { width: w - edge * 2, height: t };
  const upright = (top: number) => ({
    width: t,
    height: half - edge * 1.5,
    y: top,
  });
  return {
    a: { x: x + edge, y, ...across },
    g: { x: x + edge, y: y + half - t / 2, ...across },
    d: { x: x + edge, y: y + h - t, ...across },
    f: { x, ...upright(y + edge) },
    b: { x: x + w - t, ...upright(y + edge) },
    e: { x, ...upright(y + half + edge / 2) },
    c: { x: x + w - t, ...upright(y + half + edge / 2) },
  };
};

/** 시계 숫자 색 — 흰색에 살짝 빛(HJ, 2026-12-07) */
const CLOCK_DIGIT_COLOR = '#f5f8ff';

/**
 * 시계 숫자(HH:MM) — 확대해도 잘리지 않도록 필터 없이 그린다.
 * 꺼진 조각도 아주 옅게 그려 LCD 처럼 보이게 했다.
 * 밤에는 색 막 위에 한 번 더 그려(clock-glow 층) 어두워지지 않고 빛나 보이게 한다.
 */
const ClockDigits = ({
  minutes,
  testId,
}: {
  minutes: number;
  testId?: string;
}) => {
  const { x, y, w, h } = DESK_CLOCK;
  const text = formatClock(minutes);
  const total = DIGIT.w * 4 + DIGIT.gap * 2 + DIGIT.colon;
  const screenH = h - 4.2;
  // 기울임(skewX -6°)은 숫자 아래쪽을 왼쪽으로 밀어서, 평균 밀림(높이 절반만큼)을 되돌려 준다.
  const slant = Math.tan((6 * Math.PI) / 180) * (DIGIT.h / 2);
  const left = x + (w - total) / 2;
  const top = y + 1.6 + (screenH - DIGIT.h) / 2;
  const starts = [
    left,
    left + DIGIT.w + DIGIT.gap,
    left + DIGIT.w * 2 + DIGIT.gap + DIGIT.colon,
    left + DIGIT.w * 3 + DIGIT.gap * 2 + DIGIT.colon,
  ];
  const digits = text.replace(':', '').split('').map(Number);
  const colonX = left + DIGIT.w * 2 + DIGIT.gap + DIGIT.colon / 2 - 0.3;

  return (
    <g
      data-testid={testId}
      data-time={text}
      role='img'
      aria-label={`시계 ${text}`}
      fill={CLOCK_DIGIT_COLOR}
    >
      {digits.map((digit, i) => {
        const rects = segmentRects(0, 0);
        return (
          <g key={i} transform={`translate(${starts[i] + slant} ${top}) skewX(-6)`}>
            {(Object.keys(rects) as (keyof typeof rects)[]).map((name) => (
              <rect
                key={name}
                {...rects[name]}
                rx={DIGIT.t / 2}
                opacity={SEGMENTS_ON[digit].includes(name) ? 1 : 0.035}
              />
            ))}
          </g>
        );
      })}
      <rect
        x={colonX}
        y={top + DIGIT.h * 0.28}
        width={0.6}
        height={0.6}
        rx={0.3}
      />
      <rect
        x={colonX}
        y={top + DIGIT.h * 0.64}
        width={0.6}
        height={0.6}
        rx={0.3}
      />
    </g>
  );
};

/**
 * 탁상 디지털 시계 — 몸통·화면·숫자를 코드로 그린다(그림 파일 없음).
 * 시각이 바뀌면 켜진 세그먼트만 바뀐다. 밤에는 화면 빛이 조금 번진다.
 */
const DeskClock = ({ minutes, glow }: { minutes: number; glow: number }) => {
  const { x, y, w, h } = DESK_CLOCK;
  return (
    <g data-prop='clock'>
      <g clipPath='url(#gl-desk-surface)'>
        <ellipse
          cx={x + w / 2}
          cy={y + h + 0.6}
          rx={w * 0.62}
          ry={1.8}
          fill='url(#gl-contact-desk)'
          opacity={0.7}
        />
      </g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={2.2}
        fill='#f4ede2'
        stroke='#d6c7b1'
        strokeWidth={0.5}
      />
      <rect
        data-clock-screen='true'
        x={x + 1.6}
        y={y + 1.6}
        width={w - 3.2}
        height={h - 4.2}
        rx={1.1}
        fill='#263041'
      />
      {glow > 0 && (
        <rect
          x={x - 3}
          y={y - 3}
          width={w + 6}
          height={h + 4}
          rx={5}
          fill='#dfe8ff'
          opacity={0.16 * glow}
          style={{ mixBlendMode: 'screen' }}
        />
      )}
      <ClockDigits minutes={minutes} testId='desk-clock-time' />
      {/* 다리 두 개 */}
      <rect x={x + 3} y={y + h - 0.4} width={2.2} height={0.9} fill='#c9b89f' />
      <rect
        x={x + w - 5.2}
        y={y + h - 0.4}
        width={2.2}
        height={0.9}
        fill='#c9b89f'
      />
    </g>
  );
};

/**
 * 시간대 빛 — 방 전체에 색 막(multiply)을 덮고, 그 위에 조명 빛(screen)을 얹는다.
 * multiply 는 밝은 곳은 그 색으로 물들이고 어두운 곳은 그대로 두어 "그림이 어두워진" 느낌이 나고,
 * screen 은 반대로 밝게만 더해서 막 위에서도 등불이 켜진 것처럼 보인다.
 */
const RoomLightLayer = ({
  height,
  minutes,
  viewX,
  viewW,
  roomStyle,
}: {
  minutes: number;
  viewX: number;
  viewW: number;
  roomStyle: RoomStyle;
  height: number;
}) => {
  const period = timeOfDayAt(minutes);
  const { shade } = ROOM_LIGHT[period];
  const brownNight = roomStyle === 'brown' && period === 'night';
  return (
    <g data-layer='light' data-time={period} pointerEvents='none'>
      <rect
        x={viewX}
        y={0}
        width={viewW}
        height={height}
        className='gl-fade'
        fill={brownNight ? '#413c50' : (shade?.color ?? '#ffffff')}
        opacity={brownNight ? 0.47 : (shade?.opacity ?? 0)}
        style={{ mixBlendMode: 'multiply' }}
      />
    </g>
  );
};

/**
 * 아이맥 화면 자리(장면 좌표) — 그림 속 파란 바탕화면 영역을 재서 옮겼다(이미지 1094×922 중 x 28~1066, y 26~610).
 */

/**
 * 밤의 아이맥 화면 빛(HJ, 2026-12-07) — 화면은 스스로 빛나서 방 색 막을 받지 않아야 한다.
 * 1. 색 막 위에 화면 부분만 다시 그린다. 아바타 머리·어깨가 화면 앞에 있으므로
 *    아바타 실루엣을 검게 만든 마스크로 그 부분은 빼서, 사람은 여전히 화면 "앞"에 있다.
 * 2. 화면 둘레 벽과 책상에 차가운 빛이 번진다(screen 합성).
 */
const ImacGlow = ({
  screen,
  clipPath,
  avatarSilhouette,
  glow,
  level = 1,
}: {
  screen: ScenePart;
  clipPath: string;
  avatarSilhouette?: React.ReactNode;
  glow: number;
  /** 화면이 켜진 정도(0~1) */
  level?: number;
}) => {
  const { x, y, w, h } = screen;
  return (
    <g data-layer='imac-glow' pointerEvents='none'>
      <defs>
        <filter id='gl-silhouette'>
          <feFlood floodColor='#000' />
          <feComposite in2='SourceAlpha' operator='in' />
        </filter>
        <mask
          id='gl-imac-not-avatar'
          maskUnits='userSpaceOnUse'
          x={x - 60}
          y={y - 60}
          width={w + 120}
          height={h + 160}
        >
          <rect
            x={x - 60}
            y={y - 60}
            width={w + 120}
            height={h + 160}
            fill='#fff'
          />
          {avatarSilhouette && (
            <g filter='url(#gl-silhouette)'>{avatarSilhouette}</g>
          )}
        </mask>
        <radialGradient id='gl-screen-glow'>
          <stop stopColor='#dceaff' stopOpacity={0.75} />
          <stop offset='.5' stopColor='#b9d2ff' stopOpacity={0.25} />
          <stop offset='1' stopColor='#b9d2ff' stopOpacity={0} />
        </radialGradient>
      </defs>
      <g mask='url(#gl-imac-not-avatar)'>
        <g style={{ mixBlendMode: 'screen' }} opacity={0.55 * glow}>
          <ellipse
            cx={x + w / 2}
            cy={y + h / 2}
            rx={w * 0.95}
            ry={h * 1.05}
            fill='url(#gl-screen-glow)'
          />
        </g>
        <g clipPath={clipPath} opacity={(0.35 + 0.55 * glow) * level}>
          <ImagePart part={screen} />
        </g>
      </g>
    </g>
  );
};

/**
 * 사람 테두리 빛(림 라이트, HJ A안 2026-12-07).
 * 사람은 화면 쪽을 보고 있어 우리에게는 등이 보인다 — 밤에 등이 어두운 건 자연스럽고,
 * 대신 앞쪽 빛(아이맥 화면·책상 조명)이 머리·헤드폰·어깨 테두리를 넘어와 밝힌다(역광).
 * 1. 아바타 실루엣(알파)에서 조금 깎아 낸(erode) 실루엣을 빼면 테두리 띠만 남는다.
 * 2. 띠를 살짝 흐려 빛 색을 입히고 screen 합성으로 얹는다.
 * 3. 의자까지 빛나면 어색해서 위쪽(머리~어깨)만 남기는 세로 마스크를 씌운다.
 * 책상 조명(왼쪽)은 따뜻한 빛을 왼쪽 어깨에 넓게 살짝 더한다.
 */
const AvatarRim = ({
  avatarPart,
  avatarSilhouette,
  screenOn,
  lampOn,
  glow,
}: {
  avatarPart: SceneAnchor;
  avatarSilhouette: React.ReactNode;
  screenOn: boolean;
  lampOn: boolean;
  glow: number;
}) => {
  const { x, y, w } = avatarPart;
  const fadeTop = y;
  const fadeBottom = y + 95;
  return (
    <g
      data-layer='avatar-rim'
      data-avatar-rim-source={screenOn ? 'screen' : 'reading-lamp'}
      pointerEvents='none'
    >
      <defs>
        <filter id='gl-rim-edge' x='-5%' y='-5%' width='110%' height='110%'>
          <feMorphology
            in='SourceAlpha'
            operator='erode'
            radius='1.0'
            result='inner'
          />
          <feComposite
            in='SourceAlpha'
            in2='inner'
            operator='out'
            result='edge'
          />
          <feGaussianBlur in='edge' stdDeviation='0.38' result='soft' />
          <feFlood floodColor={screenOn ? '#d8e7ff' : '#ffe2bb'} />
          <feComposite in2='soft' operator='in' />
        </filter>
        <filter id='gl-rim-fill'>
          <feFlood floodColor='#ffcf94' />
          <feComposite in2='SourceAlpha' operator='in' />
        </filter>
        <linearGradient
          id='gl-rim-fade'
          gradientUnits='userSpaceOnUse'
          x1='0'
          y1={fadeTop}
          x2='0'
          y2={fadeBottom}
        >
          <stop stopColor='#fff' />
          <stop offset='.7' stopColor='#fff' stopOpacity={0.6} />
          <stop offset='1' stopColor='#fff' stopOpacity={0} />
        </linearGradient>
        <linearGradient
          id='gl-rim-lamp-side'
          gradientUnits='userSpaceOnUse'
          x1={x + w * 0.2}
          y1='0'
          x2={x + w * 0.55}
          y2='0'
        >
          <stop stopColor='#fff' />
          <stop offset='1' stopColor='#fff' stopOpacity={0} />
        </linearGradient>
        <mask
          id='gl-rim-mask'
          maskUnits='userSpaceOnUse'
          x={x - 5}
          y={fadeTop - 5}
          width={w + 10}
          height={fadeBottom - fadeTop + 10}
        >
          <rect
            x={x - 5}
            y={fadeTop - 5}
            width={w + 10}
            height={fadeBottom - fadeTop + 10}
            fill='url(#gl-rim-fade)'
          />
        </mask>
        <mask
          id='gl-rim-lamp-mask'
          maskUnits='userSpaceOnUse'
          x={x - 5}
          y={fadeTop - 5}
          width={w + 10}
          height={fadeBottom - fadeTop + 10}
        >
          <rect
            x={x - 5}
            y={fadeTop - 5}
            width={w + 10}
            height={fadeBottom - fadeTop + 10}
            fill='url(#gl-rim-lamp-side)'
          />
        </mask>
      </defs>
      <g mask='url(#gl-rim-mask)' style={{ mixBlendMode: 'screen' }}>
        {(screenOn || lampOn) && (
          <g
            filter='url(#gl-rim-edge)'
            opacity={glow * (screenOn ? 0.51 : 0.56)}
          >
            {avatarSilhouette}
          </g>
        )}
        {lampOn && (
          <g mask='url(#gl-rim-lamp-mask)'>
            <g filter='url(#gl-rim-fill)' opacity={0.24 * glow}>
              {avatarSilhouette}
            </g>
          </g>
        )}
      </g>
    </g>
  );
};

const CARD_FONT =
  "Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";

/**
 * 공유 카드 글자 층 — 바닥 쪽에 어두운 띠를 깔고 이름·숫자·올해의 책을 얹는다.
 * SVG 안에 그려서 "이미지로 저장"할 때 장면과 함께 한 장으로 나간다.
 * 띠를 바닥 쪽에 둔 이유: 책장과 사람(장면의 주인공)을 가리지 않는 유일한 빈 곳이다.
 */
const ShareCard = ({ card }: { card: ShareCardInfo }) => {
  const title =
    card.yearBook && card.yearBook.title.length > 14
      ? `${card.yearBook.title.slice(0, 13)}…`
      : card.yearBook?.title;
  return (
    <g data-layer='share-card' fontFamily={CARD_FONT}>
      <defs>
        <linearGradient id='gl-card-band' x1='0' y1='0' x2='0' y2='1'>
          <stop stopColor='#141c30' stopOpacity={0} />
          <stop offset='.35' stopColor='#141c30' stopOpacity={0.55} />
          <stop offset='1' stopColor='#141c30' stopOpacity={0.82} />
        </linearGradient>
      </defs>
      <text
        x={20}
        y={36}
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize={15}
        fontWeight={700}
        fill='#2b3550'
        opacity={0.75}
      >
        page0127.
      </text>
      <rect x={0} y={780} width={540} height={180} fill='url(#gl-card-band)' />
      <text
        x={24}
        y={884}
        fontSize={27}
        fontWeight={800}
        fill='#fff'
        letterSpacing={-0.5}
      >
        {card.ownerName}의 서재
      </text>
      <text x={24} y={912} fontSize={14} fill='#fff' opacity={0.88}>
        {card.year}년 {card.yearCount}권 · 지금까지 {card.totalCount}권 다 읽음
      </text>
      {card.yearBook && (
        <g data-card-book>
          <text
            x={492}
            y={826}
            textAnchor='middle'
            fontSize={10.5}
            fontWeight={700}
            fill='#fff'
            opacity={0.9}
          >
            올해의 책
          </text>
          <rect x={460} y={833} width={64} height={94} rx={2} fill='#fff' />
          {card.yearBook.cover ? (
            <image
              href={card.yearBook.cover}
              x={462}
              y={835}
              width={60}
              height={90}
              preserveAspectRatio='xMidYMid slice'
            />
          ) : (
            <rect x={462} y={835} width={60} height={90} fill='#cbbfae' />
          )}
          <text
            x={492}
            y={942}
            textAnchor='middle'
            fontSize={9.5}
            fill='#fff'
            opacity={0.85}
          >
            {title}
          </text>
        </g>
      )}
    </g>
  );
};

export const LibraryScene = ({
  plan,
  personality,
  avatar,
  hairstyle = 'default',
  hairColor = 'natural-black',
  outfit = 'season',
  outfitColor = 'default',
  headphones = false,
  props: storedProps,
  background,
  backgroundTimed = false,
  backgroundOvercast = false,
  showSeaCloud = false,
  windowTree,
  showDistantBuildings = Boolean(windowTree),
  wings,
  balanceWingBooks = false,
  categoryDividers,
  expandedBookcase,
  showExpansion = true,
  extendBackdrop: liveRoom = false,
  verticalFrame,
  propPositions,
  animateCatChanges = false,
  visitingCat = false,
  catHasEvidence = false,
  catInteractive = false,
  catAppearance = 'cheese',
  onFloorCatReady,
  label,
  minutes,
  cloudMinutes,
  lampLevel = 1,
  showClock,
  roomStyle = DEFAULT_ROOM_STYLE,
  card,
  yearDisplay,
  deskBadges,
  onDeskBadgeClick,
  boardNotes,
  boardEmptyState,
  unreadGuestbookCount = 0,
  onBoardGuestbook,
  readingGoal,
  onReadingGoalClick,
  tastes = [],
  onPlacedTastesChange,
  placedRewards,
  hideSeasonalPlant,
  season,
  christmasOrnaments,
  replayMonth,
  visibleBookIds,
  layoutTastes = tastes,
  earnedProps = [],
  reserveVase,
  weather = 'clear',
  newYear,
  profilePhoto,
  calendar,
  onCalendarClick,
  overlay,
  profilePhotoStyle = 'frame',
  freshBookIds,
  insertingBookId,
  deskBooks,
  onDeskStackClick,
  onBookClick,
  onTasteClick,
  expandedTaste,
}: LibrarySceneProps) => {
  const sceneId = useId();
  const props = resolveDeskProps(storedProps);
  const walnut = roomStyle === 'brown';
  const walnutChairFilter = `${sceneId}-walnut-chair`;
  const walnutRugFilter = `${sceneId}-walnut-rug`;
  const walnutDecorFilter = `${sceneId}-walnut-decor`;
  const kumquatFilter = `${sceneId}-kumquat-canopy`;
  const imacClipId = `${sceneId}-imac-screen`;
  const imacClip = `url(#${imacClipId})`;
  const bookcase =
    expandedBookcase?.art ?? (walnut ? walnutBookcase : blueBookcase);
  const roomArt = walnut ? WALNUT_ROOM : BLUE_ROOM;
  const room = { ...sceneAssets.room, src: roomArt.src };
  const alignedWindow = walnut
    ? {
        ...room,
        x: room.x + (room.w * (1 - WALNUT_ROOM.windowAlignment.widthScale)) / 2,
        y: room.y + WALNUT_ROOM.windowAlignment.offsetY,
        w: room.w * WALNUT_ROOM.windowAlignment.widthScale,
      }
    : room;
  const roomLook = personality ? ROOM_LOOKS[personality] : undefined;
  const wardrobe = avatarWardrobe(outfit, season ?? 'autumn', outfitColor);
  const period = timeOfDayAt(minutes);
  const light = ROOM_LIGHT[period];
  const lighthouseGlow = { dawn: 0.12, day: 0, dusk: 0.38, night: 0.82 }[period];
  const lighthouseGlowId = `${sceneId}-lighthouse-glow`;
  const coastal = isCoastalBackground(background);
  const lighthouse = coastal ? COAST_LIGHTHOUSE : SEA_LIGHTHOUSE;
  const lighthouseLampX = lighthouse.x + lighthouse.w / 2;
  const lighthouseLampY = lighthouse.y + lighthouse.h * 0.18;
  const cloudOpacity = light.shade ? 0.38 : 0.55;
  const lampGlow = light.lampGlow * lampLevel;
  const overcast = weather === 'rain';
  const sunlight = overcast
    ? 0
    : { dawn: 0.23, day: 1, dusk: 0.42, night: 0 }[period];
  // 밤과 장마에는 햇살 무늬가 없는 같은 구도의 바탕을 쓴다.
  const diffuse = overcast || period === 'night';
  const sunErase = diffuse ? 0 : light.sunPatches;
  const redrawWindowFrame = walnut || diffuse || sunErase > 0;
  const sharedSea = isSeaBackground(background);
  const movingSky = (sharedSea && showSeaCloud) || isCityBackground(background);
  const floorMaskId =
    sharedSea && !diffuse && sunErase < 1 ? `${sceneId}-floor-light` : undefined;
  const roomBase = diffuse ? { ...room, src: roomArt.diffuse } : room;
  const surface = (
    <RoomSurface
      room={roomBase}
      softening={roomArt.sunlightSoftening}
      strength={sunErase}
      mask={floorMaskId ? `url(#${floorMaskId})` : undefined}
    />
  );
  const { stage } = plan;
  const decorRows = [...plan.wall, ...plan.upper];
  const propSpans = new Map<number, { l: number; r: number }>();
  const reservedProps = new Map<string, TasteSpot & PropShelfSpot>(
    decorRows.flatMap(({ props, b, l, r, slots }, rowIndex) => {
      if (!props?.length) return [];
      const first = props.at(-1)!;
      const groupLeft = first.cx - first.width / 2;
      const rightmost = props[0];
      const groupWidth = rightmost.cx + rightmost.width / 2 - groupLeft;
      const last = slots.at(-1);
      const desiredLeft = last
        ? slotEnd(last) + TASTE_BOOK_GAP
        : (l + r - groupWidth) / 2;
      const shift = Math.min(0, desiredLeft - groupLeft);
      propSpans.set(rowIndex, { l: groupLeft + shift, r: groupLeft + shift + groupWidth });
      return props.map(({ id, cx, height }) => [
        id,
        { cx: cx + shift, bottom: b, rowIndex, size: height },
      ] as const);
    })
  );
  // 지구본·엽서·화분은 선반이 꽉 차면 책상·창가·바닥을 쓰는 전용 소품이다.
  // 좌우 확장 칸의 좌표도 여기서 방 좌표로 맞춘다.
  const reserveTopic = (row: ShelfRow, rowIndex: number, offset: number) => {
    for (const { accent, x, w } of row.slots) {
      if (!accent || isShelfTaste(accent.id)) continue;
      reservedProps.set(accent.id, {
        cx: offset + x + w + ACCENT_GAP + accent.width / 2,
        bottom: row.b, size: accent.height, rowIndex,
      });
    }
  };
  decorRows.forEach((row, i) => reserveTopic(row, i, 0));
  if (showExpansion && expandedBookcase) {
    for (const side of ['left', 'right'] as const) {
      expandedBookcase.wings[side].forEach((row) => reserveTopic(row, -1, WING_OFFSETS[side]));
    }
    expandedBookcase.top.forEach(({ row }) => reserveTopic(row, -1, 0));
  }
  const travelMapShelf = plan.travelMapShelf;
  const mapShelfRow = travelMapShelf
    ? decorRows.findIndex((row) => row.label === travelMapShelf.label)
    : undefined;
  const authorShelfRow = plan.authorShelf
    ? decorRows.findIndex((row) => row.label === plan.authorShelf?.frame.label)
    : undefined;
  const bookendShelfRow = plan.bookendShelf
    ? decorRows.findIndex((row) => row.label === plan.bookendShelf?.label)
    : undefined;
  const lifeShelfRow = plan.lifeBookShelf
    ? decorRows.findIndex(({ label }) => label === plan.lifeBookShelf?.label)
    : undefined;
  const shelfProfile = profilePhoto ? plan.shelfProfile : undefined;
  const profileRow = shelfProfile && decorRows.findIndex(({ label }) => label === shelfProfile.shelfLabel);
  const reservedShelfRows = [
    lifeShelfRow,
    profileRow,
    mapShelfRow,
    authorShelfRow,
    bookendShelfRow,
    ...Array.from(reservedProps.values(), ({ rowIndex }) => rowIndex),
  ];
  const deskCalendar = calendar ? plan.deskCalendar : undefined;
  const calendarRow = deskCalendar
    ? decorRows.findIndex(({ label }) => label === deskCalendar.shelfLabel)
    : undefined;
  const hasScienceGlobe = tastes.includes('science-globe');
  const hasLaptop = tastes.includes('development-laptop');
  const firstLedge = stage.ledges ? decorRows[0] : undefined;
  const globeOnShelf = layoutTastes.includes('science-globe')
    ? (reservedProps.get('science-globe') ?? propShelfSpot(
        decorRows,
        Boolean(stage.ledges),
        GLOBE_WIDTH,
        GLOBE_HEIGHT,
        [calendarRow, ...reservedShelfRows]
      ) ??
      (firstLedge && authorShelfRow !== 0 && firstLedge.r + GLOBE_WIDTH + 7 < WINDOW_FRAME.x
        ? extendLedge(firstLedge, GLOBE_WIDTH)
        : null))
    : null;
  const topicRows = [
    ...reservedShelfRows,
    calendarRow,
    globeOnShelf?.rowIndex,
  ];
  const signatureOnShelf = personality
    ? SHELF_SIGNATURES[personality]
    : undefined;
  const signatureShelfSpot = signatureOnShelf
    ? (reservedProps.get(signatureOnShelf.id) ?? propShelfSpot(
        decorRows,
        Boolean(stage.ledges),
        signatureOnShelf.w,
        signatureOnShelf.h,
        topicRows
      ))
    : null;
  if (signatureShelfSpot) topicRows.push(signatureShelfSpot.rowIndex);
  const flexibleTopics = BOOK_TOPIC_IDS.filter((id) => !isShelfTaste(id));
  const topicProps = flexibleTopics.filter((id) => layoutTastes.includes(id)).map(
    (id) => {
      const { aspect, size, fallback } = BOOK_TOPIC_ASSETS[id];
      const shelf = reservedProps.get(id) ?? propShelfSpot(
        decorRows, Boolean(stage.ledges), size * aspect, size, topicRows
      );
      if (shelf) topicRows.push(shelf.rowIndex);
      const position = shelf
        ? { cx: shelf.cx, bottom: shelf.bottom, place: 'shelf' }
        : fallback;
      return {
        place: position.place,
        node: () => tastes.includes(id) && (
          <g key={id} data-topic-placement={position.place}>
            <TasteProp
              id={id}
              delay={propDelays?.get(id)}
              cx={position.cx}
              bottom={position.bottom}
              size={size}
              shelfContact={position.place === 'shelf'}
              expanded={expandedTaste === id}
              onSelect={onTasteClick}
            />
          </g>
        ),
      };
    }
  );
  const wide = showExpansion && Boolean(wings || expandedBookcase);
  const topExtension = wide ? (expandedBookcase?.top ?? []) : [];
  const paintedBookcase = wide && expandedBookcase
    ? expandedBookcaseArtwork[roomStyle]
    : undefined;
  // SVG 안의 그림은 브라우저가 늦게 요청한다. 실제로 그리는 확장 책장 한 장만 먼저 받는다.
  if (paintedBookcase) preload(paintedBookcase.src, { as: 'image', fetchPriority: 'high' });
  const vase = sceneAssets.props.find(
    (part) => part.id === 'vase' && (reserveVase || isPropVisible(part, props))
  );
  const vaseSpot = vase
    ? (reservedProps.get(vase.id) ?? propShelfSpot(
        decorRows, Boolean(stage.ledges), vase.w, vase.h, topicRows
      ))
    : null;
  if (vaseSpot) topicRows.push(vaseSpot.rowIndex);

  const wallMap = stage.right
    ? TASTE_WORLD_MAP.outerWall
    : TASTE_WORLD_MAP.besideWindow;
  // 선반에 놓인 지도는 아래쪽 중앙을 기준으로 윗판과 여백을 둔다.
  const mapHeight = travelMapShelf
    ? Math.min(
        (travelMapShelf.r - travelMapShelf.l) / TASTE_WORLD_MAP.aspect,
        travelMapShelf.b - travelMapShelf.t
      ) * TASTE_WORLD_MAP.shelfScale
    : wallMap.width / TASTE_WORLD_MAP.aspect;
  const parts = sceneAssets;
  const hasShelvedBooks = visibleBookIds ? visibleBookIds.size > 0 :
    [...plan.wall, ...plan.upper].some((row) => row.slots.length > 0) ||
    Boolean(wings?.left.length || wings?.right.length);
  const sides: Side[] = ['left', 'right'];
  const wingLayouts = wide
    ? sides.map((side) => ({
        side,
        layout: wingLayout(
          side,
          wings?.[side] ?? [],
          bookcase,
          expandedBookcase?.wings[side],
          balanceWingBooks,
          categoryDividers
        ),
      }))
    : [];
  // 같은 선반 안에서 그림 경계의 틈만 닫고 실제 책의 왼쪽 시작점은 유지한다.
  const joinedRows = new Map<ShelfRow, ShelfRow>();
  if (wide) {
    const reserved = new Set(
      topicRows.flatMap((index) => index === undefined ? [] : [decorRows[index]])
    );
    const section = (row: ShelfRow, side?: Side) => ({
      row,
      offset: side ? WING_OFFSETS[side] : 0,
      reserved: reserved.has(row) || row.slots.some(({ accent }) => accent && !isShelfTaste(accent.id)),
    });
    const join = (sections: Parameters<typeof joinShelfSections>[0], anchor: Side) => {
      for (const [original, positioned] of joinShelfSections(sections, anchor)) {
        joinedRows.set(original, positioned);
      }
    };

    for (const { side, layout } of wingLayouts) {
      const inside = plan.wall.filter((_, index) => index % 2 === (side === 'left' ? 0 : 1));
      inside.forEach((row, index) => {
        const outer = layout.rows[index];
        if (!outer) return;
        const calendarRight = side === 'left' && row.label === deskCalendar?.shelfLabel
          ? deskCalendar.bookRight
          : undefined;
        const center = { ...section(row), reserved: reserved.has(row) && calendarRight === undefined };
        const wing = section(outer, side);
        const hasDedicatedDisplay = row.label === plan.bookendShelf?.label ||
          row.label === plan.authorShelf?.frame.label;
        const centerSection = { ...center, reserved: center.reserved || hasDedicatedDisplay };
        const [left, right] = side === 'left' ? [wing, centerSection] : [centerSection, wing];
        if (expandedBookcase) {
          join([left, right], 'left');
          return;
        }
        // 예시 책을 양쪽에 채운 시안은 기존 창가 기준 정렬을 유지한다.
        join(side === 'left' && !hasDedicatedDisplay
          ? [left, { ...right, fixed: true }]
          : [left, right], side === 'left' ? 'right' : 'left');

        const positioned = [left, right].map((item) => ({
          ...item,
          row: joinedRows.get(item.row) ?? item.row,
        }));
        const centered = centerShelfRun(positioned[0], positioned[1], calendarRight);
        [left, right].forEach(({ row: original }, idx) => {
          if (centered[idx] !== positioned[idx].row) joinedRows.set(original, centered[idx]);
        });
      });
    }

    const upper = wingLayouts.flatMap(({ side, layout }) => {
      const row = layout.rows.at(-1);
      return row ? [section(row, side)] : [];
    });
    const upperSections = [...upper, ...plan.upper.map((row) => section(row))]
      .sort((a, b) => a.row.l + a.offset - b.row.l - b.offset);
    const lifeIndex = upperSections.findIndex(({ row }) => row.label === plan.lifeBookShelf?.label);
    if (lifeIndex >= 0) {
      const display = { ...upperSections[lifeIndex], fixed: true, clearance: 8 };
      join([...upperSections.slice(0, lifeIndex), display], 'right');
      join([display, ...upperSections.slice(lifeIndex + 1)], 'left');
    } else {
      join(upperSections, 'left');
    }
    join(topExtension.map(({ row }) => section(row)), 'left');
  }
  const positionedRow = (row: ShelfRow) => joinedRows.get(row) ?? row;
  const alignedRows = [...plan.wall, ...plan.upper].map(positionedRow);
  const shelfTastes = layoutTastes.filter(isShelfTaste);
  const activeSignature = signatureOnShelf ?? (personality ? deskSignature[personality] : undefined);
  const positionedWings = wingLayouts.map(({ side, layout }) => {
    const rows = layout.rows.map(positionedRow);
    const decorations = wingShelfDecor(side, rows, activeSignature?.id, shelfTastes.includes('plaster-bust'));
    return { side, layout: { ...layout, rows }, decorations };
  });
  const wingTasteRows = shelfTastes.length
    ? positionedWings.flatMap(({ side, layout, decorations }) =>
        wingTasteShelves(layout.rows, decorations, WING_OFFSETS[side])
      )
    : [];
  const topTasteRows = topExtension.map(({ row }) => positionedRow(row));
  const mainTasteRows = [
    ...alignedRows.map((row, index) => {
      const span = propSpans.get(index);
      return span ? { ...row, bookGap: span } : row;
    }),
    ...wingTasteRows,
  ];
  const tasteRows = [...mainTasteRows, ...topTasteRows];
  // 확장 선반에서는 이어 꽂힌 책이 합쳐진 칸의 경계를 넘을 수 있다.
  const availableTasteRows = wingTasteRows.length
    ? tasteRows.map((row) => ({
        ...row,
        slots: tasteRows.flatMap((other) =>
          Math.abs(row.b - other.b) <= 1 ? other.slots.filter(({ x, w, categoryDivider }) =>
            x + w > row.l && x - (categoryDivider ? SHELF_CATEGORY_DIVIDER_SIZE + SHELF_CATEGORY_DIVIDER_GAP : 0) < row.r
          ) : []
        ),
      }))
    : tasteRows;
  // 예약 소품은 책 옆으로 이동한 폭만 비우고 프레임·달력 등 전용 칸은 보호한다.
  const reservedTasteRows = topicRows.filter((index) => index === undefined || !propSpans.has(index));
  const allocatedTastes = earnedShelfPlacements(tasteRows);
  allocatedTastes.push(...shelfTastes.flatMap((id) => {
    const position = reservedProps.get(id);
    return position ? [{ id, ...position }] : [];
  }));
  allocatedTastes.push(...placeShelfTastes(
    availableTasteRows,
    shelfTastes.filter((id) => !allocatedTastes.some((spot) => spot.id === id)),
    reservedTasteRows
  ));
  const remainingTastes = shelfTastes.filter((id) => !allocatedTastes.some((spot) => spot.id === id));
  // 작은 서재는 달력이 걸린 왼쪽 벽을 피하고 오른쪽 벽에 보조 선반을 쓴다.
  const extraLedge: ShelfRow | undefined = stage.ledges && remainingTastes.length
    ? { ...WALL_LEDGES[1], label: '소품 선반', l: 351, r: 471, slots: [] }
    : undefined;
  if (remainingTastes.length) {
    const tops = extraLedge ? [extraLedge] : sides.map((side): ShelfRow => {
      const { base, rows } = bookcase.cabinets[side];
      const b = stage.upper || wide
        ? (topExtension[0]?.y ?? bookcase.upper.y)
        : rows[(stage[side] ?? 1) - 1].y;
      return { l: base.x, r: base.x + base.w, t: b - 44, b, label: `${side} 윗판`, slots: [] };
    });
    allocatedTastes.push(...placeOnCabinetTops(tops, remainingTastes, tasteRows.length));
  }
  const { rows: cabinetBookRows, tastes: placedShelfTastes } = interleaveShelfTastes(
    alignedRows, wingTasteRows, allocatedTastes,
    stage.ledges || categoryDividers ? 0 : plan.wall.length,
    [authorShelfRow, bookendShelfRow, profileRow, calendarRow]
  );
  const liftWallCalendar = stage.left === 2 && remainingTastes.length > 0;
  const occupiedShelfRows = [...topicRows, ...placedShelfTastes.map(({ rowIndex }) => rowIndex)];
  // 그릴 때와 같은 좌표를 쓴다. 양옆 책장 좌표는 가운데 장면 기준으로 합친다.
  const renderedRows = cabinetBookRows.map((row, index) => {
    if (wide) return row;
    if (deskCalendar && index === calendarRow) return fillShelfRow(row, deskCalendar.bookRight);
    return occupiedShelfRows.includes(index) ? row : fillShelfRow(row);
  });
  const arrivals = freshBookIds?.size ? shelfArrivalDelays(freshBookIds, [
    { rows: renderedRows, offset: 0 },
    { rows: topTasteRows, offset: 0 },
    ...positionedWings.map(({ side, layout }) => ({ rows: layout.rows, offset: WING_OFFSETS[side] })),
  ]) : undefined;
  // 미리보기와 MP4 모두 세 번째 완독 책의 등장 시각을 그대로 사용한다.
  const propDelays = arrivals && new Map(earnedProps.flatMap(({ id, earnedBookId }) => {
    const delay = earnedBookId ? arrivals.get(earnedBookId) : undefined;
    return delay === undefined ? [] : [[id, delay] as const];
  }));
  const wideShadeRows: ShelfFrame[] = [];
  for (const { side, layout } of wingLayouts) {
    const columns = plan.wall.filter((_, index) => index % 2 === (side === 'left' ? 0 : 1));
    columns.forEach((row, index) => {
      const outer = layout.rows[index];
      const offset = WING_OFFSETS[side];
      wideShadeRows.push({
        ...row,
        l: Math.min(row.l, outer.l + offset),
        r: Math.max(row.r, outer.r + offset),
      });
    });
  }
  if (wide) {
    wideShadeRows.push({ label: '창 위 선반', l: -59, r: 592, t: 218, b: 274 });
    if (topExtension.length) {
      const left = topExtension[0].row;
      const right = topExtension.at(-1)!.row;
      wideShadeRows.push({ ...left, label: '맨 위 선반', r: right.r });
    }
  }
  const litShelfRows = [
    ...(stage.ledges ? [] : cabinetBookRows),
    ...wingLayouts.flatMap(({ side, layout }) =>
      layout.rows.map((row) => ({
        ...row,
        l: row.l + WING_OFFSETS[side],
        r: row.r + WING_OFFSETS[side],
      }))
    ),
  ].filter(({ slots }) => slots.length > 0);
  const storageParts = sides
    .filter((side) => stage[side])
    .map((side) => bookcase.cabinets[side].base);
  const basicShelfCount = !wide && stage.left === stage.right &&
    (stage.left === 1 || stage.left === 2) ? stage.left : undefined;
  const shelfRows = sides.flatMap((side) => {
    const rows = bookcase.cabinets[side].rows.slice(0, stage[side] ?? 0);
    if (!basicShelfCount) return rows;

    // The top rail, side panels and dividers are painted as one piece at these stages.
    const bottom = rows[0];
    const top = rows[basicShelfCount - 1].y;
    return [{
      ...bottom,
      src: basicBookcaseArtwork(walnut, basicShelfCount),
      y: top,
      h: bottom.y + bottom.h - top,
    }];
  });
  const sunlitCabinets = [
    ...storageParts,
    ...shelfRows,
    ...(stage.upper ? [bookcase.upper] : []),
    ...topExtension,
    ...wingLayouts.flatMap(({ side, layout }) =>
      [
        layout.cabinet.base,
        ...layout.cabinet.rows,
        { ...layout.top, x: layout.x, w: layout.w },
      ].map((part) => ({ ...part, x: part.x + WING_OFFSETS[side] }))
    ),
  ];
  const avatarPart = avatar === 'none' ? undefined : parts.avatars[avatar];
  const avatarLayers =
    avatarPart && avatar !== 'none'
      ? avatarLayersFor(
          avatarPart,
          avatar,
          wardrobe.garment,
          hairstyle,
          hairColor,
          headphones
        )
      : [];
  const avatarSilhouette = avatarPart
    ? <AvatarLayers layers={avatarLayers} />
    : undefined;
  const deskVisible = props.desk !== false;
  const deskStackCx =
    hasLaptop && deskVisible ? DESK_STACK_LEFT_CX : DESK_STACK_CX;
  const rewardsByProp = new Map(
    Object.values(placedRewards ?? {}).map((reward) => [reward.prop, reward])
  );
  const plant = parts.props.find(({ id }) => id === 'plant')!;
  const plantPlacement =
    propPositions?.plant ??
    (wide
      ? { y: Math.max(plant.y, bookcase.cabinets.right.base.y + 4) }
      : undefined);
  const seasonalArt = season && hasShelvedBooks && !hideSeasonalPlant
    ? seasonalKumquat(season)
    : undefined;
  let seasonProp: (ScenePart & { artFilter?: string }) | undefined;
  if (seasonalArt) {
    const anchor = placeProp(plant, plantPlacement);
    const w = Math.min(seasonalArt.w, anchor.w + 17);
    const h = (seasonalArt.h * w) / seasonalArt.w;
    const { contact } = seasonalArt;
    const bottom = anchor.y + anchor.h - 1;
    const radius = w * contact.radius;
    const shadowOffsetX = w * (contact.x - 0.5);
    const shadowOffsetY = -h * (1 - contact.y);
    seasonProp = {
      id: seasonalArt.id,
      src: seasonalArt.src,
      artFilter: walnut ? `url(#${walnutDecorFilter})` : undefined,
      x: anchor.x + anchor.w / 2 - w * contact.x,
      y: bottom - h * contact.y,
      w,
      h,
      shadow: {
        surface: 'floor',
        contacts: [
          [shadowOffsetX, shadowOffsetY, radius, 2.4, 0.64],
          [shadowOffsetX, shadowOffsetY + 0.3, radius * 1.55, 4.2, 0.2],
        ],
      },
    };
  }

  const visibleProps = parts.props
    .filter(
      (part) =>
        part.id !== 'vase' &&
        (!seasonProp || part.id !== 'plant') &&
        (personality !== 'others-day' || part.id !== 'radio') &&
        (!wide || part.id !== 'print-olive') &&
        (hasShelvedBooks || part.id !== 'rug') &&
        isPropVisible(part, props)
    )
    .map((part) => {
      const reward = rewardsByProp.get(part.id);
      const artwork =
        part.id === 'rug'
          ? roomLook?.rug
          : part.id === 'print-olive'
            ? roomLook?.artwork
            : part.id === 'reading-stand' && personality === 'next-page'
              ? ROOM_SIGNATURE_PROPS.novel.src
              : undefined;
      const placement =
        part.id === 'plant' ? plantPlacement : propPositions?.[part.id];
      const positioned = placeProp(
        {
          ...part,
          src:
            (part.id === 'cat' ? undefined : reward?.src) ??
            artwork ??
            (walnut ? walnutPropImages[part.id] : undefined) ??
            part.src,
        },
        placement
      );
      const defaultWalnutRug =
        walnut && part.id === 'rug' && positioned.src === part.src && !reward?.finish;
      const defaultWalnutDecor = walnut && positioned.src === part.src &&
        (part.id === 'plant' || part.id === 'mug');
      const placed = {
        ...positioned,
        artFilter:
          walnut && part.id === 'chair'
            ? `url(#${walnutChairFilter})`
            : defaultWalnutRug
              ? `url(#${walnutRugFilter})`
              : reward?.finish
                ? `url(#${sceneId}-${reward.id})`
                : defaultWalnutDecor
                  ? `url(#${walnutDecorFilter})`
                  : undefined,
      };
      return part.id === 'mug' && deskStackCx === DESK_STACK_LEFT_CX
        ? { ...placed, x: deskStackCx - placed.w / 2 }
        : placed;
    });
  const rug = visibleProps.find((part) => part.id === 'rug');
  const standing = visibleProps.filter((part) => part !== rug);
  const catPart = standing.find((part) => part.id === 'cat');
  const desiredCat: CatFrame | undefined = catPart && {
    key: [
      visitingCat,
      catAppearance,
      catPart.src,
      catPart.x,
      catPart.y,
      catPart.w,
      catPart.h,
      catPart.flip,
    ].join('|'),
    part: visitingCat
      ? {
          ...catPart,
          shadow: { surface: 'desk', contacts: [[0, 0, 11, 1.4, 0.42]] },
        }
      : catPart,
    appearance: catAppearance,
    visiting: visitingCat,
  };
  const [retainedCat, setRetainedCat] = useState(desiredCat);
  const catChanged = retainedCat?.key !== desiredCat?.key;
  // 사라질 그림이 있을 때만 유지한다. 돌려보기에서는 해당 컷의 자리로 바로 그린다.
  if (catChanged && (!animateCatChanges || !retainedCat)) {
    setRetainedCat(desiredCat);
  }
  const shownCat = animateCatChanges ? retainedCat : desiredCat;
  const cat = shownCat && (
    <SceneCat
      frame={shownCat}
      interactive={catInteractive || Boolean(catHasEvidence && onTasteClick)}
      animation={
        animateCatChanges ? (catChanged ? 'leave' : 'enter') : undefined
      }
      onSelect={
        catHasEvidence && onTasteClick
          ? (opener) => onTasteClick('cat-visit', opener)
          : undefined
      }
      onLeave={() => setRetainedCat(desiredCat)}
      floorRef={onFloorCatReady}
      expanded={expandedTaste === 'cat-visit'}
    />
  );
  const chairPart = standing.find((part) => part.id === 'chair');
  const splitChair = avatarPart ? chairPart : undefined;
  const chairClipId = `${sceneId}-chair`;
  const deskPart = standing.find((part) => part.id === 'desk');
  const radio =
    personality === 'others-day'
      ? parts.props.find((part) => part.id === 'radio')
      : undefined;
  const personalityArt =
    personality === 'underline'
      ? { ...PERSONALITY_ASSETS.pencilCup, id: 'personality-pencil-cup' }
      : personality === 'new-frame'
        ? { ...PERSONALITY_ASSETS.cube, id: 'personality-cube' }
        : (radio ??
          (personality ? deskSignature[personality] : undefined) ??
          (signatureShelfSpot ? undefined : signatureOnShelf));
  const personalityDeskFoot =
    personalityArt && 'foot' in personalityArt ? personalityArt.foot : 1;
  const personalityDeskProp: ScenePart | undefined = deskPart &&
    personalityArt && {
      ...personalityArt,
      x: radio
        ? deskPart.x + 8
        : deskPart.x +
          deskPart.w -
          (personalityArt.w > 30 ? 23 : 26) -
          personalityArt.w / 2,
      y: deskPart.y + 7.5 - personalityArt.h * personalityDeskFoot,
      shadow: {
        surface: 'desk',
        contacts: [[
          0,
          (personalityDeskFoot - 1) * personalityArt.h,
          personalityArt.w * 0.46,
          1.4,
          0.52,
        ]],
      },
    };
  const shelfPersonalityProp: ScenePart | undefined =
    signatureShelfSpot && signatureOnShelf
      ? {
          ...signatureOnShelf,
          x: signatureShelfSpot.cx - signatureOnShelf.w / 2,
          y: signatureShelfSpot.bottom - signatureOnShelf.h * signatureOnShelf.foot,
        }
      : undefined;
  const laptop =
    hasLaptop && deskPart
      ? {
          cx: deskPart.x + deskPart.w / 2 + TASTE_LAPTOP.deskOffset,
          bottom: deskPart.y + 4.3,
          size: LAPTOP_HEIGHT,
        }
      : null;
  const laptopPlaced = Boolean(laptop);

  // 예약 칸과 빈 칸 배치가 모두 끝난 뒤의 결과만 꾸미기 목록에 전달한다.
  useLayoutEffect(() => {
    if (!onPlacedTastesChange) return;
    const placed = tastes.filter((id) => {
      if (isShelfTaste(id)) return placedShelfTastes.some((spot) => spot.id === id);
      if (id === 'development-laptop') return laptopPlaced;
      return true;
    });
    onPlacedTastesChange(placed);
  }, [laptopPlaced, onPlacedTastesChange, placedShelfTastes, tastes]);

  const laptopGlow = period === 'night' ? lampGlow : 0;
  const mugPart = standing.find((part) => part.id === 'mug');
  const globeDesk =
    laptop && (mugPart || deskBooks?.reading.length) ? undefined : deskPart;
  const globe = hasScienceGlobe && (
    <g
      data-globe-placement={
        globeOnShelf ? 'shelf' : globeDesk ? 'desk' : 'floor'
      }
    >
      <TasteProp
        id='science-globe'
        delay={propDelays?.get('science-globe')}
        cx={
          globeOnShelf?.cx ??
          (globeDesk ? globeDesk.x + (laptop ? 15 : globeDesk.w - 13) : 379)
        }
        bottom={globeOnShelf?.bottom ?? (globeDesk ? globeDesk.y + 5.5 : 718)}
        size={wide && globeOnShelf ? GLOBE_HEIGHT * TASTE_GLOBE.expandedShelfScale : GLOBE_HEIGHT}
        shelfContact={Boolean(globeOnShelf)}
        onSelect={onTasteClick}
        expanded={expandedTaste === 'science-globe'}
      />
    </g>
  );
  const computerPart = standing.find((part) => part.id === 'computer');
  const imacScreen = computerPart && { ...IMAC_SCREEN, src: imacWallpaper(minutes) };
  const taskTarget =
    computerPart ?? standing.find((part) => part.id === 'reading-stand');
  const deskLamp = standing.find((part) => part.id === 'desk-lamp');
  const lampLayout =
    deskLamp && deskPart ? deskLightGeometry(deskPart, taskTarget) : null;
  const lampOn = Boolean(lampLayout);
  const yearWidth = 20;
  // 책상 위에 읽는 중 책이 쌓이면 컵은 그 더미 맨 위로 올라간다(HJ 12/8)
  const mugLift =
    deskBooks && deskVisible ? stackHeight(deskStackOf(deskBooks.reading)) : 0;
  const liftedMug =
    mugPart && mugLift > 0
      ? // 컵 그림의 둥근 밑면이 책 위에 떠 보여서(HJ 12/8) 2만큼 내려 앉히고 책 윗면 아래는 잘라 낸다
        { ...mugPart, x: deskStackCx - 8, y: mugPart.y - mugLift + 2 }
      : undefined;
  const deskItems = [
    ...standing.filter((part) =>
      ['desk-lamp', 'radio', 'mug'].includes(part.id)
    ),
    personalityDeskProp,
    laptop && { x: laptop.cx - 24, w: 48 },
    globeDesk && {
      x: globeDesk.x + (laptop ? 15 : globeDesk.w - 13) - 15,
      w: 30,
    },
    deskBooks?.reading.length ? { x: deskStackCx - 18, w: 36 } : null,
  ];
  const clockOnDesk = showClock && deskVisible;
  const bookRows = [
    ...cabinetBookRows,
    ...wingLayouts.flatMap(({ layout }) => layout.rows),
    ...topExtension.map(({ row }) => row),
  ];
  const yearDisplayOnShelf = yearDisplay &&
    bookRows.some((row) => row.slots.some(({ book }) => book.id === yearDisplay.id));
  const yearX =
    yearDisplay && !yearDisplayOnShelf && deskPart
      ? [deskPart.x + deskPart.w - 31, deskPart.x + 13].find((x) =>
          deskItems.every(
            (item) =>
              !item || x + yearWidth + 2 <= item.x || x >= item.x + item.w + 2
          )
        )
      : undefined;
  const vaseDeskX =
    vase && !vaseSpot && deskPart
      ? [deskPart.x + deskPart.w - 34, deskPart.x + 7].find((x) =>
          [
            ...deskItems,
            taskTarget,
            clockOnDesk ? DESK_CLOCK : null,
            yearX !== undefined ? { x: yearX, w: yearWidth } : null,
          ].every(
            (item) =>
              !item || x + vase.w + 2 <= item.x || x >= item.x + item.w + 2
          )
        )
      : undefined;
  const vaseShelf =
    vaseSpot ??
    (vase && vaseDeskX === undefined
      ? propShelfSpot(
          topTasteRows.filter(({ slots, bookGap }, index) =>
            !slots.length && !bookGap && !occupiedShelfRows.includes(mainTasteRows.length + index)
          ),
          false,
          vase.w,
          vase.h,
          []
        )
      : null);
  const vasePlacement = vaseShelf
    ? { cx: vaseShelf.cx, bottom: vaseShelf.bottom }
    : vase && deskPart && vaseDeskX !== undefined
      ? { cx: vaseDeskX + vase.w / 2, bottom: deskPart.y + 6 }
      : null;
  // 책 더미 윗면 — 컵 그림은 여기까지만 보인다
  const stackTopY = mugPart ? mugPart.y + mugPart.h - mugLift : 0;
  const floorShadowParts: (SceneAnchor | undefined)[] = [
    ...storageParts,
    ...standing.filter((part) => part.id !== 'cat'),
    avatarPart,
    ...(wide
      ? sides.map((side) => {
          const base = bookcase.cabinets[side].base;
          return {
            ...base,
            id: `extension-${side}`,
            x: base.x + WING_OFFSETS[side],
          };
        })
      : []),
  ];

  const portraitPanorama = wide && (replayMonth !== undefined || Boolean(card));
  // 확장 책장의 결산 재생과 공유 이미지에서 축소된 방 아래까지 바닥 원화와 조명을 함께 이어 그린다.
  const surfaceHeight = portraitPanorama ? SCENE_HEIGHT * PANORAMA_WIDTH / SCENE_WIDTH : SCENE_HEIGHT;
  const viewX = wide ? -PANORAMA_MARGIN.left : 0;
  const viewW = wide ? PANORAMA_WIDTH : SCENE_WIDTH;
  // 전체 보기에서도 초광폭 화면을 덮도록 한다. 실제 그리기 범위는 SVG 뷰포트로 제한된다.
  const extendBackdrop = liveRoom && !card && replayMonth === undefined;
  const margin = extendBackdrop ? SCENE_HEIGHT * 3 : 0;
  const lightX = viewX - margin;
  const lightWidth = viewW + 2 * margin;
  const hasBoard = Boolean(
    readingGoal || deskBadges?.length || boardNotes?.length || unreadGuestbookCount || boardEmptyState
  );

  return (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      viewBox={portraitPanorama ? `0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}` :
        `${viewX} ${verticalFrame?.top ?? 0} ${viewW} ${verticalFrame?.height ?? SCENE_HEIGHT}`}
      data-room-style={roomStyle}
      role={
        onTasteClick ||
        bookRows.some((row) => row.slots.some(({ book }) => book.is_masked)) ||
        (catInteractive && shownCat) ||
        (calendar && onCalendarClick) ||
        (readingGoal && onReadingGoalClick) ||
        (hasBoard && (onBoardGuestbook || onDeskBadgeClick || boardEmptyState?.kind === 'edit'))
          ? 'group'
          : 'img'
      }
      aria-label={label}
      // 그늘·빛 막이 책 위에 덮여 있어서, 장면 전체는 눌리지 않게 하고 책(data-book-id)만 다시 눌리게 한다
      style={{
        display: 'block',
        // viewBox와 높이는 유지해 확대·탐색 기준점과 책 좌표가 달라지지 않는다.
        width: extendBackdrop ? 'max(100%, 100cqw)' : '100%',
        marginLeft: extendBackdrop ? 'min(0px, (100% - 100cqw) / 2)' : undefined,
        height: '100%',
        pointerEvents: onBookClick || onTasteClick ? 'none' : undefined,
      }}
      onClick={
        onBookClick
          ? (event) => {
              // 책마다 핸들러를 달지 않고 한곳에서 받는다(이벤트 위임) — 책이 수백 권이어도 함수는 하나
              const target = (event.target as Element).closest(
                '[data-book-id]'
              );
              const id = target?.getAttribute('data-book-id');
              if (id) onBookClick(id);
            }
          : undefined
      }
    >
      <ShadowDefs roomStyle={roomStyle} />
      <defs>
        {Object.values(placedRewards ?? {}).map(({ id, finish }) =>
          finish ? (
            <RoomFinishFilter
              key={id}
              id={`${sceneId}-${id}`}
              finish={finish}
            />
          ) : null
        )}
        <radialGradient id='gl-shelf-landing-glow'>
          <stop offset='0%' stopColor='#fffcf3' />
          <stop offset='100%' stopColor='#fffcf3' stopOpacity={0} />
        </radialGradient>
        <clipPath id='gl-room-floor'>
          <rect x={viewX} y={695} width={viewW} height={265} />
        </clipPath>
        {floorMaskId && (
          <>
            <linearGradient
              id={`${floorMaskId}-fade`}
              gradientUnits='userSpaceOnUse'
              x1={0}
              y1={695}
              x2={0}
              y2={875}
            >
              <stop stopColor='white' stopOpacity={sunErase} />
              <stop
                offset={0.12}
                stopColor='white'
                stopOpacity={Math.max(sunErase, 0.72)}
              />
              <stop
                offset={1}
                stopColor='white'
                stopOpacity={Math.max(sunErase, 0.97)}
              />
            </linearGradient>
            <mask
              id={floorMaskId}
              maskUnits='userSpaceOnUse'
              x={0}
              y={0}
              width={SCENE_WIDTH}
              height={SCENE_HEIGHT}
            >
              <rect
                width={SCENE_WIDTH}
                height={SCENE_HEIGHT}
                fill={`url(#${floorMaskId}-fade)`}
              />
            </mask>
          </>
        )}
        {redrawWindowFrame && (
          <clipPath id='gl-room-window-frame'>
            <rect
              x={WINDOW_FRAME.x - 8}
              y={WINDOW_FRAME.y - 8}
              width={WINDOW_FRAME.w + 16}
              height={WINDOW_FRAME.h + 16}
            />
          </clipPath>
        )}
        {walnut && chairPart && (
          <filter id={walnutChairFilter} colorInterpolationFilters='sRGB'>
            <feComponentTransfer>
              <feFuncR type='linear' slope={0.87} intercept={0.15} />
              <feFuncG type='linear' slope={0.86} intercept={0.045} />
              <feFuncB type='linear' slope={0.72} intercept={0.025} />
            </feComponentTransfer>
          </filter>
        )}
        {walnut && (
          <filter id={walnutDecorFilter} colorInterpolationFilters='sRGB'>
            <feComponentTransfer>
              <feFuncR type='linear' slope={0.97} intercept={0.047} />
              <feFuncG type='linear' slope={0.94} intercept={0.019} />
              <feFuncB type='linear' slope={0.88} intercept={0.01} />
            </feComponentTransfer>
          </filter>
        )}
        {imacScreen && (
          <clipPath id={imacClipId}>
            <rect
              x={IMAC_SCREEN.x}
              y={IMAC_SCREEN.y}
              width={IMAC_SCREEN.w}
              height={IMAC_SCREEN.h}
              rx={0.45}
            />
          </clipPath>
        )}
        {seasonProp && (
          <filter
            id={kumquatFilter}
            x={0}
            y={0}
            width={1}
            height={1}
            primitiveUnits='objectBoundingBox'
            colorInterpolationFilters='sRGB'
          >
            <feImage
              href={kumquatCanopyMask}
              x={0}
              y={0}
              width={1}
              height={1}
              preserveAspectRatio='none'
              result='canopy'
            />
            <feColorMatrix in='SourceGraphic' type='saturate' values='0.66' />
            <feComponentTransfer result='softColors'>
              <feFuncR type='linear' slope={0.76} intercept={0.12} />
              <feFuncG type='linear' slope={0.76} intercept={0.12} />
              <feFuncB type='linear' slope={0.76} intercept={0.12} />
            </feComponentTransfer>
            <feComposite in='softColors' in2='canopy' operator='in' result='mutedCanopy' />
            <feComposite in='SourceGraphic' in2='canopy' operator='out' result='originalColors' />
            <feComposite in='mutedCanopy' in2='originalColors' operator='arithmetic' k2={1} k3={1} />
          </filter>
        )}
        {splitChair && <ChairLayerClips id={chairClipId} woman={avatar === 'woman'} />}
      </defs>
      <g data-replay-panorama={portraitPanorama || undefined} transform={portraitPanorama ? REPLAY_PANORAMA : undefined}>
      {extendBackdrop && (
        <RoomBackdrop id={sceneId} walnut={walnut} room={roomBase} x={viewX} width={viewW} margin={margin} />
      )}
      <g data-layer='room'>
        <g mask={extendBackdrop ? `url(#${sceneId}-edges)` : undefined}>
          {wide && <SideWalls surface={surface} />}
          {surface}
          {wide && (
            <svg
              data-layer='panoramic-floor'
              x={viewX}
              y={ROOM_FLOOR_TOP}
              width={viewW}
              height={surfaceHeight - ROOM_FLOOR_TOP}
              viewBox={`0 ${ROOM_FLOOR_TOP} ${SCENE_WIDTH} ${SCENE_HEIGHT - ROOM_FLOOR_TOP}`}
              preserveAspectRatio='none'
              overflow='hidden'
              aria-hidden='true'
            >
              {surface}
            </svg>
          )}
          {redrawWindowFrame && (
            // 창틀만 다시 그리면 조명 보정으로 틀이 흐려지지 않고 벽의 위치도 그대로다.
            <g clipPath='url(#gl-room-window-frame)'>
              <ImagePart part={alignedWindow} />
            </g>
          )}
        </g>
        <g clipPath='url(#gl-window-panes)'>
          <CrossfadeWindow
            src={background}
            view={WINDOW_VIEW}
            walnut={walnut}
            animateSeaClouds={showSeaCloud}
            season={season}
          />
          {movingSky && !overcast && (
            <WindowClouds minutes={cloudMinutes ?? minutes} paintedLight={backgroundTimed ? period : undefined} />
          )}
          {!backgroundTimed && (
            // 낮엔 투명하게 두고 늘 그려 둔다 — 시간대가 바뀌면 색·짙기가 서서히 바뀐다
            <rect
              className='gl-fade'
              x={WINDOW_VIEW.x}
              y={WINDOW_VIEW.y}
              width={WINDOW_VIEW.w}
              height={WINDOW_VIEW.h}
              fill={light.windowShade?.color ?? '#ffffff'}
              opacity={light.windowShade?.opacity ?? 0}
              style={{ mixBlendMode: 'multiply' }}
            />
          )}
          {(sharedSea || coastal) && (
            <g
              className='gl-fade'
              data-layer='lighthouse-light'
              opacity={lighthouseGlow}
              aria-hidden='true'
              pointerEvents='none'
            >
              <defs>
                <radialGradient id={lighthouseGlowId}>
                  <stop stopColor='#fff5d0' stopOpacity={0.88} />
                  <stop offset={0.35} stopColor='#ffd789' stopOpacity={0.36} />
                  <stop offset={1} stopColor='#ffc682' stopOpacity={0} />
                </radialGradient>
              </defs>
              <circle
                cx={lighthouseLampX}
                cy={lighthouseLampY}
                r={coastal ? 3.1 : 5.1}
                fill={`url(#${lighthouseGlowId})`}
              />
              <circle cx={lighthouseLampX} cy={lighthouseLampY} r={coastal ? 0.43 : 0.73} fill='#fff1bd' />
            </g>
          )}
          {(!movingSky && (windowTree || showDistantBuildings)) &&
            !overcast && (
              <g
                className='gl-window-cloud'
                data-layer='window-cloud'
                data-cloud='sky'
                aria-hidden='true'
                pointerEvents='none'
                opacity={cloudOpacity}
                style={
                  {
                    '--gl-cloud-distance': `${WINDOW_VIEW.w + WINDOW_CLOUD.w}px`,
                  } as CSSProperties
                }
              >
                <ImagePart part={WINDOW_CLOUD} preserve='xMidYMid meet' />
              </g>
            )}
          {showDistantBuildings && (
            <g
              data-layer='window-distant-buildings'
              opacity={light.shade ? 0.49 : 0.72}
            >
              <ImagePart
                part={WINDOW_DISTANT_BUILDINGS}
                preserve='xMidYMax meet'
              />
            </g>
          )}
          {windowTree && (
            <g
              key={windowTree}
              className='gl-season-in'
              data-layer='window-tree'
            >
              <ImagePart
                part={{ src: windowTree, ...WINDOW_VIEW }}
                preserve='xMidYMid slice'
              />
            </g>
          )}
          {overcast && !backgroundOvercast && <RainyWindowHaze />}
          {season && (
            <g opacity={season === 'winter' && sharedSea ? 0.6 : 1}>
              <WindowWeather key={weather} kind={weather} />
            </g>
          )}
          {newYear && (
            <g className='gl-season-in'>
              <NewYearWriting year={newYear} />
            </g>
          )}
        </g>
      </g>
      {topicProps
        .filter(({ place }) => place === 'window')
        .map(({ node }) => node())}
      {shownCat?.visiting && cat}
      {calendar && !deskCalendar && (
        <g transform={liftWallCalendar ? 'translate(0 -20)' : undefined}>
          <WallCalendar calendar={calendar} onOpen={onCalendarClick} />
        </g>
      )}
      {profilePhoto && !shelfProfile &&
        (profilePhotoStyle === 'cd' ? (
          <WallCd src={profilePhoto} />
        ) : (
          <WallPhoto src={profilePhoto} />
        ))}
      {paintedBookcase && (
        <g data-layer='painted-bookcase' aria-hidden='true'>
          <ImagePart part={paintedBookcase} />
          {topExtension[0] && (
            <svg
              x={paintedBookcase.x}
              y={topExtension[0].y}
              width={paintedBookcase.w}
              height={topExtension[0].h}
              viewBox={`${paintedBookcase.x} ${paintedBookcase.y} ${paintedBookcase.w} ${bookcase.upper.h}`}
              preserveAspectRatio='none'
              overflow='hidden'
            >
              <ImagePart part={paintedBookcase} />
            </svg>
          )}
        </g>
      )}
      {wide && !paintedBookcase && (
        <g data-layer='wide-bookcase'>
          {wingLayouts.flatMap(({ side, layout }) =>
            layout.cabinet.rows.map((part) => (
              <WideShelfArtwork
                key={`${side}-${part.y}`}
                part={part}
                x={part.x + (side === 'left' ? WING_OFFSETS.left : 0)}
                width={part.w + Math.abs(WING_OFFSETS[side])}
              />
            ))
          )}
          <WideShelfArtwork
            part={bookcase.upper}
            x={bookcase.upper.x + WING_OFFSETS.left}
            width={PANORAMA_WIDTH - 9}
            backWidth={112}
          />
          {topExtension[0] && (
            <WideShelfArtwork
              part={bookcase.upper}
              x={topExtension[0].x}
              width={PANORAMA_WIDTH - 9}
              y={topExtension[0].y}
              height={topExtension[0].h}
              backWidth={112}
            />
          )}
        </g>
      )}
      {positionedWings.map(({ side, layout, decorations }) => (
        <Wing
          key={side}
          side={side}
          layout={layout}
          walnut={walnut}
          decorations={decorations}
          insertingBookId={insertingBookId}
          visibleBookIds={visibleBookIds}
          arrivals={arrivals}
          drawStorage={!paintedBookcase}
        />
      ))}
      <g data-layer='storage'>
        {!paintedBookcase && storageParts.map((part) => (
          <g key={part.id} className={freshBookIds ? 'gl-appear' : undefined}>
            <ImagePart part={part} />
          </g>
        ))}
      </g>
      <g data-layer='shelves'>
        {/* 돌려보기 중 책장이 자라면 새 칸이 서서히 나타난다 */}
        {!wide && shelfRows.map((part) => (
          <g
            key={`${part.x}-${part.y}`}
            className={freshBookIds ? 'gl-appear' : undefined}
            data-basic-bookcase={basicShelfCount}
          >
            <ImagePart part={part} />
          </g>
        ))}
        {!wide && stage.upper && (
          <g className={freshBookIds ? 'gl-appear' : undefined}>
            <ImagePart part={bookcase.upper} />
          </g>
        )}
      </g>
      {topExtension.length > 0 && (
        <g data-layer='top-shelf-extension'>
          {topExtension.map(({ row }) => (
            <g key={row.label} data-top-shelf='true'>
              <Volumes
                visibleBookIds={visibleBookIds}
                arrivals={arrivals}
                row={positionedRow(row)}
                walnut={walnut}
                insertingBookId={insertingBookId}
              />
            </g>
          ))}
        </g>
      )}
      {wide && !paintedBookcase && <BookcaseBaseJoins art={bookcase} />}
      {tastes.includes('travel-map') && (
        <g data-map-placement={travelMapShelf ? 'shelf' : 'wall'}>
          <TasteProp
            id='travel-map'
            delay={propDelays?.get('travel-map')}
            cx={
              travelMapShelf
                ? (travelMapShelf.l + travelMapShelf.r) / 2
                : wallMap.cx
            }
            bottom={travelMapShelf ? travelMapShelf.b : wallMap.top + mapHeight}
            size={mapHeight}
            onSelect={onTasteClick}
            expanded={expandedTaste === 'travel-map'}
          />
        </g>
      )}
      <g data-layer='ledges'>
        {stage.ledges &&
          plan.wall.map((row, rowIndex) => (
            <Ledge
              key={row.label}
              row={row}
              right={rowIndex === globeOnShelf?.rowIndex ? globeOnShelf.ledgeRight : undefined}
            />
          ))}
        {extraLedge && <Ledge row={extraLedge} />}
      </g>
      <g data-layer='wall-books'>
        {/* 새로 꽂힌 책은 앞에서 살짝 크게 빛나며 나타났다가 칸 안으로 쏙 들어간다(1년 돌려보기, HJ 12/8 자연스럽게).
            움직임 줄이기 설정이면 그냥 나타난다 */}
        <style>{`
          @keyframes gl-book-in { from { transform: translateY(-3px); opacity: 0 } to { transform: none; opacity: 1 } }
          .gl-book-fresh { transform-box: fill-box; transform-origin: 50% 100%; animation: gl-book-in ${ARRIVAL_MS}ms ease-out both; }
          .gl-appear { animation: gl-season-fade 0.9s ease-out both; }
          .gl-fade { transition: opacity 1.2s ease, fill 1.2s ease; }
          @keyframes gl-cat-in { from { opacity: 0 } to { opacity: 1 } }
          @keyframes gl-cat-out { from { opacity: 1 } to { opacity: 0 } }
          .gl-cat-enter { animation: gl-cat-in 0.38s ease-out both; }
          .gl-cat-leave { animation: gl-cat-out 0.22s ease-in both; }
          @keyframes gl-cat-heart { 0% { opacity: 0; } 18%, 60% { opacity: 1; } 100% { opacity: 0; transform: translateY(-8px); } }
          @media (prefers-reduced-motion: no-preference) { .gl-cat-heart { animation: gl-cat-heart 0.95s ease-out both; } }
          @keyframes gl-kumquat-glow { from { opacity: .66 } to { opacity: 1 } }
          @media (prefers-reduced-motion: no-preference) {
            .gl-kumquat-bulb { animation: gl-kumquat-glow 2.4s ease-in-out infinite alternate; }
          }
          @keyframes gl-season-fade { from { opacity: 0 } to { opacity: 1 } }
          .gl-season-in, .gl-window-in { animation: gl-season-fade 1s ease-out both; }
          @keyframes gl-cloud-drift { from { transform: translateX(0); } to { transform: translateX(var(--gl-cloud-distance)); } }
          .gl-window-cloud { transform: translateX(63px); animation: gl-cloud-drift 86s linear -28s infinite; }
          @media (prefers-reduced-motion: reduce) { .gl-book-fresh, .gl-cat-enter, .gl-season-in, .gl-appear, .gl-window-cloud { animation: none; } .gl-cat-leave, .gl-window-in { animation-duration: 1ms; } .gl-fade { transition: none; } }
        `}</style>
        {renderedRows.map((row) => (
          <Volumes
            key={row.label}
            visibleBookIds={visibleBookIds}
            row={row}
            arrivals={arrivals}
            insertingBookId={insertingBookId}
            walnut={walnut}
          />
        ))}
      </g>
      {topicProps
        .filter(({ place }) => place === 'shelf')
        .map(({ node }) => node())}
      {shelfPersonalityProp && (
        <g data-personality-prop={shelfPersonalityProp.id}>
          <ImagePart part={shelfPersonalityProp} preserve='xMidYMax meet' />
        </g>
      )}
      {plan.bookendShelf && (
        <g data-personality-prop='bookend'>
          <ImagePart
            part={{
              ...ROOM_SIGNATURE_PROPS.bookend,
              x: plan.bookendShelf.left - ROOM_SIGNATURE_PROPS.bookend.w,
              y: plan.bookendShelf.bottom - ROOM_SIGNATURE_PROPS.bookend.h,
            }}
            preserve='xMaxYMax meet'
          />
          <ImagePart
            part={{
              ...ROOM_SIGNATURE_PROPS.bookend,
              x: plan.bookendShelf.right,
              y: plan.bookendShelf.bottom - ROOM_SIGNATURE_PROPS.bookend.h,
            }}
            preserve='xMaxYMax meet'
            flip
          />
        </g>
      )}
      {(!stage.ledges || placedShelfTastes.length > 0) && (
        <EmptyShelfDecor
          rows={decorRows}
          placements={placedShelfTastes.filter(({ id }) => tastes.includes(id))}
          delays={propDelays}
          fillEmptyShelves={!stage.ledges && !wide}
          reservedRows={topicRows}
          onTasteClick={onTasteClick}
          expandedTaste={expandedTaste}
        />
      )}
      {profilePhoto && shelfProfile && (
        <ShelfProfilePhoto src={profilePhoto} {...shelfProfile} walnut={walnut} />
      )}
      {calendar && deskCalendar && (
        <DeskCalendar
          calendar={calendar}
          onOpen={onCalendarClick}
          cx={deskCalendar.cx}
          bottom={deskCalendar.bottom}
          scale={deskCalendar.scale}
        />
      )}
      {globeOnShelf && globe}
      {!stage.ledges && (
        <g data-layer='compartment-shade'>
          {(wide ? wideShadeRows : cabinetBookRows).map((row) => (
            <CompartmentShade key={row.label} row={row} />
          ))}
        </g>
      )}
      {sunlitCabinets.length > 0 && (
        <RoomSunlight
          id={`${sceneId}-cabinet-sunlight`}
          strength={sunlight}
          walnut={walnut}
          area={sunlitCabinets.map(({ x, y, w, h }) => (
            <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} />
          ))}
        />
      )}
      {plan.authorShelf && (
        <AuthorPlate
          shelf={plan.authorShelf}
          expanded={expandedTaste === 'author-shelf'}
          onSelect={onTasteClick}
        />
      )}
      <g data-layer='rug'>
        {walnut && rug?.artFilter === `url(#${walnutRugFilter})` && (
          <defs>
            <filter id={walnutRugFilter} colorInterpolationFilters='sRGB'>
              <feColorMatrix type='matrix' values='
                .95 .02 0 .0 .012
                .46 .46 0 .0 -.02
                .29 .10 .44 .0 -.04
                0 0 0 1 0
              ' />
            </filter>
          </defs>
        )}
        {rug && (
          <g data-prop='rug' clipPath='url(#gl-room-floor)'>
            <ContactShadow part={rug} surface='floor' />
            <ImagePart part={rug} />
          </g>
        )}
      </g>
      <g data-layer='floor-shadows' clipPath='url(#gl-room-floor)'>
        {floorShadowParts.map((part, i) =>
          rug && part && part === chairPart ? (
            <ellipse
              key={part.id}
              aria-hidden='true'
              data-chair-rug-contact=''
              cx={part.x + part.w / 2 + 0.6}
              cy={part.y + part.h - 0.6}
              rx={part.w * 0.42}
              ry={1.85}
              fill='url(#gl-chair-rug-contact)'
            />
          ) : (
            <ContactShadow
              key={part?.id ?? i}
              part={part}
              surface='floor'
              sunlight={
                part?.id &&
                ['desk', 'plant', 'cat-house', 'chair'].includes(
                  part.id
                )
                  ? sunlight
                  : 0
              }
            />
          )
        )}
      </g>
      <g data-layer='props'>
        {standing
          .filter((part) => part.id !== 'cat' && part.id !== 'desk-lamp')
          .map((part) => (
            <g
              key={part.id}
              data-prop={part.id}
              data-personality-prop={
                personality === 'next-page' && part.id === 'reading-stand'
                  ? 'novel'
                  : undefined
              }
            >
              {part.id === 'mug' && liftedMug ? null : (
                <>
                  <ContactShadow part={part} surface='wall' />
                  {deskVisible && part.shadow?.surface === 'desk' && (
                    <g clipPath='url(#gl-desk-surface)'>
                      <ContactShadow
                        part={part}
                        surface='desk'
                        sunlight={sunlight * 0.5}
                      />
                    </g>
                  )}
                  {part.id === 'desk' ? (
                    <RoomDesk part={part} walnut={walnut} />
                  ) : (
                    <ImagePart
                      part={part}
                      flip={part.flip}
                      clipPath={
                        part === splitChair
                          ? `url(#${chairClipId}-behind)`
                          : undefined
                      }
                    />
                  )}
                </>
              )}

              {part.id === 'computer' && imacScreen && (
                <g data-layer='imac-screen' clipPath={imacClip}>
                  <rect
                    x={imacScreen.x}
                    y={imacScreen.y}
                    width={imacScreen.w}
                    height={imacScreen.h}
                    fill='#0b1022'
                  />
                  {lampLevel > 0 && (
                    <g opacity={lampLevel}>
                      <ImagePart part={imacScreen} />
                    </g>
                  )}
                </g>
              )}
              {part.id === 'desk' && (
                <RoomSunlight
                  id={`${sceneId}-desk-sunlight`}
                  strength={sunlight}
                  walnut={walnut}
                  area={
                    <path
                      d={`M${part.x + part.w * 0.056} ${part.y + 0.8}H${part.x + part.w * 0.944}L${part.x + part.w * 0.993} ${deskFrontY(part)}V${deskEdgeY(part)}H${part.x + part.w * 0.007}V${deskFrontY(part)}Z`}
                    />
                  }
                />
              )}
              {part.id === 'desk' && lampLayout && (
                <g
                  data-prop='desk-lamp'
                  data-lamp-target={taskTarget?.id ?? 'desk'}
                >
                  <DeskLightFixture
                    layout={lampLayout}
                    walnut={walnut}
                    finish={deskLamp?.artFilter}
                  />
                </g>
              )}
            </g>
          ))}
        {hasBoard && (
          <RoomBadgeBoard
            badges={deskBadges ?? []}
            notes={boardNotes ?? []}
            emptyState={boardEmptyState}
            unreadCount={unreadGuestbookCount}
            readingGoal={readingGoal}
            onReadingGoalClick={onReadingGoalClick}
            walnut={walnut}
            onOpen={onDeskBadgeClick}
            onOpenGuestbook={onBoardGuestbook}
          />
        )}
        {!shownCat?.visiting && cat}
        {personalityDeskProp && (
          <g data-personality-prop={personalityDeskProp.id}>
            <g clipPath='url(#gl-desk-surface)'>
              <ContactShadow part={personalityDeskProp} surface='desk' />
            </g>
            <ImagePart part={personalityDeskProp} preserve='xMidYMax meet' />
          </g>
        )}
      </g>
      {vase && isPropVisible(vase, props) && vasePlacement && (
        <g data-prop='vase' data-placement={vaseShelf ? 'shelf' : 'desk'}>
          <ellipse
            cx={vasePlacement.cx}
            cy={vasePlacement.bottom + 0.12}
            rx={vase.w * 0.23}
            ry={0.85}
            fill={
              vaseShelf
                ? 'url(#gl-contact-shelf)'
                : 'url(#gl-contact-desk)'
            }
          />
          <ImagePart
            part={{
              ...vase,
              x: vasePlacement.cx - vase.w / 2,
              y: vasePlacement.bottom - vase.h * (257 / 260),
            }}
          />
        </g>
      )}
      {yearDisplay && deskPart && yearX !== undefined && (
        <g data-layer='year-book-display'>
          <ellipse
            cx={yearX + yearWidth / 2}
            cy={deskPart.y + 6}
            rx={yearWidth * 0.58}
            ry={1.3}
            fill='#6a4d37'
            opacity={0.35}
          />
          <Volume
            slot={{
              book: {
                ...yearDisplay,
                kind: 'cover',
                art: yearDisplay.detail?.cover ?? null,
                fallbackArt: yearDisplay.detail?.coverFallback,
              },
              x: yearX,
              y: deskPart.y - 26,
              w: yearWidth,
              h: 32,
            }}
            walnut={walnut}
          />
        </g>
      )}
      {laptop && (
        <g data-laptop-placement='desk'>
          <TasteProp
            id='development-laptop'
            delay={propDelays?.get('development-laptop')}
            {...laptop}
            onSelect={onTasteClick}
            expanded={expandedTaste === 'development-laptop'}
            screenGlow={laptopGlow}
          />
        </g>
      )}
      {clockOnDesk && (
        <g data-layer='clock'>
          <DeskClock minutes={minutes} glow={lampGlow} />
        </g>
      )}
      {topicProps
        .filter(({ place }) => place === 'floor')
        .map(({ node }) => node())}
      {personality === 'pause' && (
        <g data-personality-prop='knitting'>
          <ContactShadow
            part={{
              x: 120,
              y: 738,
              w: ROOM_SIGNATURE_PROPS.knitting.w,
              h: ROOM_SIGNATURE_PROPS.knitting.h,
              shadow: {
                surface: 'floor',
                contacts: [[0, -0.8, 18, 3.2, 0.43]],
              },
            }}
            surface='floor'
          />
          <ImagePart
            part={{ ...ROOM_SIGNATURE_PROPS.knitting, x: 120, y: 738 }}
            preserve='xMidYMax meet'
          />
        </g>
      )}
      {seasonProp && (
        <g
          data-season-prop={season}
          className={replayMonth === undefined ? 'gl-season-in' : undefined}
        >
          <ContactShadow
            part={seasonProp}
            surface='floor'
            sunlight={sunlight}
          />
          <g filter={`url(#${kumquatFilter})`}>
            {replayMonth !== undefined
              ? <ReplayKumquat part={seasonProp} month={replayMonth} />
              : <ImagePart part={seasonProp} />}
          </g>
          {season === 'winter' && christmasOrnaments && (
            <g transform={kumquatTransform(seasonProp, replayMonth ?? 12)}>
              <KumquatOrnaments tree={seasonProp} />
            </g>
          )}
        </g>
      )}
      {!globeOnShelf && globe}
      {deskBooks && (
        <DeskBooks
          reading={deskBooks.reading}
          wanted={deskBooks.wanted}
          deskVisible={deskVisible}
          deskStackCx={deskStackCx}
          onSelect={onDeskStackClick}
        />
      )}
      {liftedMug && (
        <g data-prop='mug' data-on-books='true'>
          <defs>
            <clipPath id='gl-mug-on-books'>
              <rect
                x={liftedMug.x - 4}
                y={liftedMug.y - 4}
                width={liftedMug.w + 8}
                height={stackTopY + 0.4 - (liftedMug.y - 4)}
              />
            </clipPath>
          </defs>
          <ellipse
            cx={liftedMug.x + 7.5}
            cy={stackTopY + 0.12}
            rx={liftedMug.w * 0.34}
            ry={1.2}
            fill='url(#gl-contact-desk)'
            opacity={0.85}
          />
          <g clipPath='url(#gl-mug-on-books)'>
            <ImagePart part={liftedMug} />
          </g>
        </g>
      )}

      {props.ereader && deskVisible && <EReader />}
      <g data-layer='avatar'>
        <AvatarLayers layers={avatarLayers} tint={wardrobe.tint} />
      </g>
      {splitChair && (
        <g data-layer='chair-front'>
          <ImagePart
            part={splitChair}
            flip={splitChair.flip}
            clipPath={`url(#${chairClipId}-front)`}
          />
          {avatar === 'woman' && <ChairSeatContact chair={splitChair} />}
        </g>
      )}
      {personality === 'character' && chairPart && (
        <g data-personality-prop='cushion'>
          <ImagePart
            part={{
              ...ROOM_SIGNATURE_PROPS.cushion,
              x: chairPart.x + 7,
              y: chairPart.y + 5,
            }}
            preserve='xMidYMin meet'
          />
        </g>
      )}
      {hasShelvedBooks && season === 'winter' && splitChair && (
        <ChairBlanket chair={splitChair} />
      )}
      {season && (
        <SeasonTint
          season={season}
          rainy={overcast}
          strength={overcast ? 1 : 0.46}
          viewX={lightX}
          viewW={lightWidth}
          height={surfaceHeight}
        />
      )}
      <RoomColorGrade
        style={roomStyle}
        x={lightX}
        width={lightWidth}
        height={surfaceHeight}
      />
      {lampLevel === 0 && (
        <g data-layer='ceiling-lights-off' fill={walnut ? '#8b6d53' : '#a39780'}>
          {/* 이미지에 그려진 등 테두리를 살리고 전구 면만 어둡게 한다. */}
          <ellipse cx={270} cy={23.5} rx={12.8} ry={4.5} />
          <ellipse cx={270} cy={108.4} rx={11.7} ry={4.1} />
          <ellipse cx={270} cy={171.2} rx={10.6} ry={3.8} />
        </g>
      )}
      <RoomLightLayer
        height={surfaceHeight}
        minutes={minutes}
        viewX={lightX}
        viewW={lightWidth}
        roomStyle={roomStyle}
      />
      {laptop && (
        <LaptopScreenEmission
          {...laptop}
          glow={laptopGlow}
          off={lampLevel === 0}
        />
      )}
      {season === 'winter' && (
        <WinterLights
          glow={light.shade ? (0.5 + 0.5 * light.lampGlow) * lampLevel : 0}
        />
      )}
      {litShelfRows.length > 0 && (
        <ShelfReadingLights
          rows={litShelfRows}
          continuousShelves={wideShadeRows}
          glow={light.shade ? lampGlow : 0.08}
        />
      )}
      {deskPart && lampLayout && (
        <DeskTaskLight
          target={taskTarget}
          desk={deskPart}
          layout={lampLayout}
          avatarSilhouette={avatarSilhouette}
          glow={lampGlow}
        />
      )}
      {/* 밤빛(사람 테두리·아이맥 화면·시계 숫자) — 늘 그려 두고 낮엔 투명하게, 시간대가 바뀌면 서서히 */}
      <g className='gl-fade' opacity={light.shade ? 1 : 0}>
        {avatarPart && (computerPart || lampOn) && (
          <AvatarRim
            avatarPart={avatarPart}
            avatarSilhouette={avatarSilhouette}
            screenOn={Boolean(imacScreen) && lampLevel > 0}
            lampOn={lampOn}
            glow={lampGlow}
          />
        )}
        {imacScreen && lampLevel > 0 && (
          <ImacGlow
            screen={imacScreen}
            clipPath={imacClip}
            avatarSilhouette={avatarSilhouette}
            glow={lampGlow}
            level={lampLevel}
          />
        )}
        {clockOnDesk && (
          <g data-layer='clock-glow' opacity={0.76} pointerEvents='none'>
            <ClockDigits minutes={minutes} />
          </g>
        )}
      </g>
      </g>
      {overlay}
      {card && <ShareCard card={card} />}
    </svg>
  );
};
