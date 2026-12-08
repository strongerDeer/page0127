'use client';

import { useState } from 'react';

import {
  type BackgroundSeason,
  WINDOW_PANES,
  WINDOW_VIEW,
} from '../config/backgrounds';
import {
  type PropPart,
  sceneAssets,
  type ScenePart,
  type ShadowSurface,
} from '../config/sceneAssets';
import { isPropVisible, type PropVisibility } from '../model/props';
import {
  bluenessMatrix,
  isOriginalTheme,
  ORIGINAL_THEME,
  type RoomTheme,
} from '../model/roomTheme';
import {
  allocate,
  type RoomPlan,
  type ShelfBook,
  type ShelfFrame,
  type ShelfRow,
  type ShelfSlot,
  type Side,
  wingFrames,
} from '../model/shelfLayout';
import { formatClock, ROOM_LIGHT, timeOfDayAt } from '../model/timeOfDay';
import {
  DESK_STACK_CX,
  DeskBooks,
  deskStackOf,
  stackHeight,
} from './DeskBooks';
import {
  ChairBlanket,
  NewYearWriting,
  RainyWindowHaze,
  SeasonProp,
  SeasonTint,
  WindowWeather,
  WinterLights,
} from './SeasonEffects';
import { TasteProp } from './TasteProp';
import { DESK_CALENDAR, DeskCalendar, WallCalendar } from './WallCalendar';

import type { CalendarMonth } from '../model/calendar';
import type { ShareCardInfo } from '../model/shareCard';
import type { TasteId } from '../model/tasteProps';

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

const placeProp = (
  part: PropPart,
  placement: PropPlacement | undefined
): PropPart & { flip?: boolean } => {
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

export type AvatarChoice = 'woman' | 'man' | 'none';

export type LibrarySceneProps = {
  plan: RoomPlan;
  avatar: AvatarChoice;
  props: PropVisibility;
  /** 창밖 배경 그림 주소 */
  background: string;
  /** 창밖 그림이 이미 그 시간대 그림이면 색 막을 씌우지 않는다 */
  backgroundTimed?: boolean;
  /** 아바타 그림을 바꿔 끼우기(재미나이 고해상도 테스트) */
  avatarSrc?: string;
  /** 양옆 확장(가로로 밀어 보는 서재) — 각 쪽에 꽂을 책 */
  wings?: Record<Side, ShelfBook[]>;
  /** 확장 모드에서 옮겨 둔 소품 자리 */
  propPositions?: Record<string, PropPlacement>;
  label: string;
  /** 서울 기준 자정부터 몇 분 — 빛(새벽·낮·저녁·밤)과 시계 바늘이 여기서 정해진다 */
  minutes: number;
  /** 조명이 켜진 정도(0 = 끔, 1 = 그 시간대만큼) — 돌려보기 시작에 불이 서서히 켜진다 */
  lampLevel?: number;
  /** 책상 위 탁상 디지털 시계를 놓을지(책상을 끄면 같이 사라진다) */
  showClock: boolean;
  /** 방 테마 색(파란 부분만 바꾼다). 기본 블루 = 원본 그림 */
  theme?: RoomTheme;
  /** 읽은 장르로 생긴 취향 소품(많이 읽은 순) — 책장 틈·빈 칸에 놓는다 */
  tastes?: TasteId[];
  /** 소품 위·아바타 아래에 더 그릴 것(책상 위 책 더미, 방명록 쪽지, 돌려보기 달 표시) */
  children?: React.ReactNode;
  /**
   * 소품마다 따로 고른 색(HJ, 2026-12-07 "카펫이나 컵… 커스텀") — 방 테마와 같은 필터를 그 소품에만 씌운다.
   * 고르지 않은 소품은 방 테마 색을 따른다.
   */
  propThemes?: Record<string, RoomTheme>;
  /** 계절 — 창밖에 날리는 것(벚꽃잎·비·낙엽·눈)과 겨울 전구 */
  season?: BackgroundSeason;
  /** 방 빛(밤 색 막)보다 위에 얹는 것 — 1년 돌려보기 달 표시처럼 시간대와 상관없이 또렷해야 하는 것 */
  overlay?: React.ReactNode;
  /** 벽걸이 달력 — 그달 다 읽은 날에 도장 */
  calendar?: CalendarMonth | null;
  /** 프로필 사진 — 왼쪽 벽에 액자로 건다(HJ 12/8) */
  profilePhoto?: string | null;
  /** 프로필 사진을 거는 모양 — 나무 액자 또는 CD 케이스(앨범 표지처럼) */
  profilePhotoStyle?: 'frame' | 'cd';
  /** 여름 장마철 — 흐린 창밖·비·햇빛 무늬 없음·회색빛(HJ 12/8 C안) */
  rainy?: boolean;
  /** 새해 기간이면 맞이하는 해 — 창 유리에 흰 마커 글씨 */
  newYear?: number | null;
  /** 1년 돌려보기에서 이번 달에 새로 꽂힌 책 — 위에서 내려와 꽂힌다 */
  freshBookIds?: ReadonlySet<string>;
  /** 책상 위(읽는 중)·옆 바닥(읽고 싶어요) 책 더미 */
  deskBooks?: { reading: ShelfBook[]; wanted: ShelfBook[] };
  /** 책장의 책을 눌렀을 때 — 책 id */
  onBookClick?: (id: string) => void;
  /** 공유 카드 글자(이름·권수·올해의 책)를 장면 위에 얹는다 — 방 보기에서만 */
  card?: ShareCardInfo;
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
const WING_OFFSETS: Record<Side, number> = { left: -130, right: 128 };

const ImagePart = ({
  part,
  preserve = 'none',
}: {
  part: Pick<ScenePart, 'src' | 'x' | 'y' | 'w' | 'h'>;
  preserve?: string;
}) => (
  <image
    href={part.src}
    x={part.x}
    y={part.y}
    width={part.w}
    height={part.h}
    preserveAspectRatio={preserve}
  />
);

/**
 * 창밖 그림 — 계절·시간대가 바뀌면 새 그림이 옛 그림 위로 서서히 겹쳐 나타난다(HJ 12/8 "전환 자연스럽게").
 * 옛 그림을 state 로 잠깐 들고 있다가, 새 그림이 다 나타나면(animationend) 치운다.
 */
const CrossfadeWindow = ({ src }: { src: string }) => {
  const [layers, setLayers] = useState<string[]>([src]);
  // 렌더 중에 이전 값을 기억하는 패턴(useEffect 없이 props 변화에 맞춰 state 를 고친다)
  if (layers[layers.length - 1] !== src) {
    setLayers([layers[layers.length - 1], src]);
  }
  return (
    <>
      {layers.map((layer, i) => (
        <g
          key={layer}
          className={i > 0 ? 'gl-season-in' : undefined}
          onAnimationEnd={i > 0 ? () => setLayers([layer]) : undefined}
        >
          <ImagePart
            part={{ src: layer, ...WINDOW_VIEW }}
            preserve='xMidYMid slice'
          />
        </g>
      ))}
    </>
  );
};

/** 독서등 빛 — 갓 둘레 작은 빛 + 의자 쪽으로 퍼지는 빛줄기 + 바닥의 동그란 빛 */
const FloorLampGlow = ({
  lamp,
  strength,
}: {
  lamp: Pick<ScenePart, 'x' | 'y' | 'w' | 'h'>;
  strength: number;
}) => {
  const sx = lamp.x + lamp.w / 2;
  const sy = lamp.y + lamp.h * 0.13;
  // 의자(아바타) 왼쪽 어깨~무릎 쪽
  const beam = `M${sx - 3} ${sy} L${sx + 6} ${sy} L${sx + 150} ${sy + 170} L${sx + 60} ${sy + 190} Z`;
  return (
    <g
      data-layer='floor-lamp-glow'
      style={{ mixBlendMode: 'screen' }}
      opacity={strength}
    >
      <defs>
        <radialGradient id='gl-floor-lamp' fy='0.3'>
          <stop offset='0' stopColor='#ffe3b0' stopOpacity={0.8} />
          <stop offset='1' stopColor='#ffb35c' stopOpacity={0} />
        </radialGradient>
        <linearGradient
          id='gl-floor-lamp-beam'
          gradientUnits='userSpaceOnUse'
          x1={sx}
          y1={sy}
          x2={sx + 105}
          y2={sy + 180}
        >
          <stop offset='0' stopColor='#ffe3b0' stopOpacity={0.7} />
          <stop offset='1' stopColor='#ffb35c' stopOpacity={0} />
        </linearGradient>
        <filter
          id='gl-floor-lamp-blur'
          x='-20%'
          y='-20%'
          width='140%'
          height='140%'
        >
          <feGaussianBlur stdDeviation={6} />
        </filter>
      </defs>
      <ellipse
        cx={sx}
        cy={sy - 2}
        rx={lamp.w * 1.3}
        ry={lamp.w * 0.9}
        fill='url(#gl-floor-lamp)'
      />
      <path
        d={beam}
        fill='url(#gl-floor-lamp-beam)'
        filter='url(#gl-floor-lamp-blur)'
      />
      <ellipse
        cx={sx + 110}
        cy={lamp.y + lamp.h + 36}
        rx={58}
        ry={9}
        fill='url(#gl-floor-lamp)'
        opacity={0.6}
      />
    </g>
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
    <g data-layer='wall-cd' pointerEvents='none'>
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
          <stop offset='0.55' stopColor='#e9eef5' />
          <stop offset='0.7' stopColor='#cbd8f0' />
          <stop offset='0.82' stopColor='#f2d8ea' />
          <stop offset='0.92' stopColor='#d7efe4' />
          <stop offset='1' stopColor='#c2ccd8' />
        </radialGradient>
      </defs>
      {/* 전원 줄 — 바닥 쪽으로 곧게 */}
      <path
        d={`M${cx} ${y + size} V${y + size + 120}`}
        stroke='#e6e2db'
        strokeWidth={1.4}
      />
      <path
        d={`M${cx + 0.5} ${y + size} V${y + size + 120}`}
        stroke='#2c3e55'
        strokeOpacity={0.08}
        strokeWidth={0.6}
      />
      {/* 본체 */}
      <rect
        x={x + 1.4}
        y={y + 2.2}
        width={size}
        height={size}
        rx={3}
        fill='#2c3e55'
        opacity={0.16}
      />
      <rect x={x} y={y} width={size} height={size} rx={3} fill='#f7f5f0' />
      <rect
        x={x}
        y={y}
        width={size}
        height={size}
        rx={3}
        fill='none'
        stroke='#ddd8cf'
        strokeWidth={0.5}
      />
      {/* 스피커 구멍 */}
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((col) => (
          <circle
            key={`${row}-${col}`}
            cx={x + 4.5 + col * 1.8}
            cy={y + size - 8.5 + row * 1.8}
            r={0.45}
            fill='#cfc9bf'
          />
        ))
      )}
      {/* 돌아가는 CD: 무지개빛 판 + 가운데 프로필 라벨 */}
      <g className='gl-cd-disc'>
        <circle cx={cx} cy={cy} r={disc} fill='url(#gl-cd-shine)' />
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
      <circle
        cx={cx}
        cy={cy}
        r={2.2}
        fill='#f7f5f0'
        stroke='#cfc9bf'
        strokeWidth={0.4}
      />
      {/* 투명 덮개 반사 */}
      <circle
        cx={cx}
        cy={cy}
        r={disc + 1.5}
        fill='none'
        stroke='#fff'
        strokeOpacity={0.7}
        strokeWidth={0.6}
      />
      <path
        d={`M${cx - disc * 0.75} ${cy - disc * 0.2} A${disc} ${disc} 0 0 1 ${cx - disc * 0.1} ${cy - disc * 0.78}`}
        fill='none'
        stroke='#fff'
        strokeOpacity={0.55}
        strokeWidth={1.4}
        strokeLinecap='round'
      />
    </g>
  );
};

/**
 * 전자책 리더(HJ 12/8 읽는 방식 C안) — 책상 위 작은 거치대에 세운 리더. 사람 머리에 가리지 않게
 * 오른쪽 어깨 쪽으로 비켜 둔다. GPT 그림이 오기 전까지 쓰는 코드 그림이다.
 */
const EReader = () => {
  const deskTop = 605;
  const w = 30;
  const h = 40;
  const cx = 296;
  const x = cx - w / 2;
  const y = deskTop - h - 6;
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
      {/* 거치대 다리 */}
      <path
        d={`M${cx - 9} ${deskTop} L${cx - 4} ${y + h - 2} M${cx + 9} ${deskTop} L${cx + 4} ${y + h - 2}`}
        stroke='#c9c2b8'
        strokeWidth={1.6}
        strokeLinecap='round'
      />
      <rect
        x={x - 2}
        y={y + h - 3}
        width={w + 4}
        height={4}
        rx={1}
        fill='#d8d1c6'
      />
      {/* 본체와 e-ink 화면 */}
      <rect x={x} y={y} width={w} height={h} rx={2.6} fill='#2e3138' />
      <rect
        x={x + 2.6}
        y={y + 3}
        width={w - 5.2}
        height={h - 8.5}
        rx={0.6}
        fill='#ecebe4'
      />
      {[0, 1, 2, 3, 4, 5, 6].map((line) => (
        <rect
          key={line}
          x={x + 4.6}
          y={y + 6 + line * 3.6}
          width={line === 6 ? 10 : w - 9.2}
          height={1}
          fill='#9a9a94'
        />
      ))}
      <rect
        x={x + w / 2 - 3}
        y={y + h - 4.2}
        width={6}
        height={1.2}
        rx={0.6}
        fill='#4a4e57'
      />
      <path
        d={`M${x + 2.6} ${y + 9} L${x + 9} ${y + 3} H${x + 13} L${x + 2.6} ${y + 13} Z`}
        fill='#fff'
        opacity={0.25}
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
}: {
  part: ScenePart | undefined;
  surface: ShadowSurface;
}) => {
  if (!part || part.shadow?.surface !== surface) return null;
  return (
    <>
      {part.shadow.contacts.map(([dx, dy, rx, ry, opacity], i) => (
        <ellipse
          key={i}
          data-shadow-for={part.id}
          cx={part.x + part.w / 2 + dx}
          cy={part.y + part.h + dy}
          rx={rx}
          ry={ry}
          fill={`url(#gl-contact-${surface})`}
          opacity={opacity}
        />
      ))}
    </>
  );
};

/** 책 그림. 깨지면 대체 주소로 한 번 더, 그것도 깨지면 바탕색만 남긴다 */
/**
 * 그림을 칸에 꽉 채우는 방식(HJ A안, 2026-12-07).
 * 칸 크기는 추정값(책등 폭 = 쪽수로 어림, 표지 = 140×210mm)이라 그림의 실제 비율과 다르다.
 * 'meet'(다 보이게 줄임)로 넣으면 좌우에 바탕색 띠가 드러났다.
 * - 책등: 'none' — 몇 픽셀 늘리는 정도라 티가 안 나고, 책등 글씨가 잘리지 않는다.
 * - 표지: 'slice' — 비율은 지키고 칸을 덮은 뒤 넘치는 위아래(또는 좌우)만 조금 자른다. 얼굴이 늘어나 보이면 안 돼서다.
 */
const FIT: Record<ShelfSlot['book']['kind'], string> = {
  spine: 'none',
  cover: 'xMidYMid slice',
};

const BookArt = ({ slot }: { slot: ShelfSlot }) => {
  const { book } = slot;
  const [src, setSrc] = useState(book.art);
  if (!src) return null;
  return (
    <image
      href={src}
      x={slot.x}
      y={slot.y}
      width={slot.w}
      height={slot.h}
      preserveAspectRatio={FIT[book.kind]}
      onError={() =>
        setSrc((current) =>
          current !== book.fallbackArt ? (book.fallbackArt ?? null) : null
        )
      }
    />
  );
};

const Volume = ({ slot, fresh }: { slot: ShelfSlot; fresh?: boolean }) => (
  <g
    className={fresh ? 'gl-book-fresh' : undefined}
    data-book={slot.book.demo ? 'demo' : 'real'}
    data-book-id={slot.book.detail ? slot.book.id : undefined}
    style={
      slot.book.detail
        ? { cursor: 'pointer', pointerEvents: 'visiblePainted' }
        : undefined
    }
  >
    <title>
      {slot.book.demo ? `예시 책 · ${slot.book.title}` : slot.book.title}
    </title>
    {/* 책 뒤 그늘 — 오른쪽 아래로 살짝 */}
    <rect
      x={slot.x - 0.12}
      y={slot.y + 0.35}
      width={slot.w + 0.48}
      height={slot.h - 0.35}
      fill='#2c536d'
      opacity={0.2}
    />
    <rect
      x={slot.x}
      y={slot.y}
      width={slot.w}
      height={slot.h}
      fill={slot.book.color}
    />
    <BookArt key={slot.book.art ?? slot.book.id} slot={slot} />
    {/* 입체감 — 책등은 둥근 등처럼 양 끝이 어둡고, 표지는 오른쪽 모서리만 살짝 어둡다.
        책 사이 틈도 이 어두운 끝이 만든다 */}
    <rect
      x={slot.x}
      y={slot.y}
      width={slot.w}
      height={slot.h}
      fill={
        slot.book.kind === 'cover'
          ? 'url(#gl-book-cover-edge)'
          : 'url(#gl-book-spine-round)'
      }
    />
  </g>
);

const Volumes = ({
  row,
  freshBookIds,
}: {
  row: ShelfRow;
  freshBookIds?: ReadonlySet<string>;
}) => {
  if (!row.slots.length) return null;
  return (
    <g data-shelf={row.label}>
      {/* 선반 바닥에 닿는 빛 띠 */}
      <rect
        x={row.l}
        y={row.b - 0.8}
        width={row.r - row.l}
        height={0.8}
        fill='#3c6180'
        opacity={0.2}
      />
      {row.slots.map((slot, i) => (
        <Volume
          key={`${slot.book.id}-${i}`}
          slot={slot}
          fresh={freshBookIds?.has(slot.book.id)}
        />
      ))}
      {/* 책 밑동 그늘 — 선반 바닥에 닿는 곳이 가장 어둡다 */}
      <rect
        x={row.slots[0].x - 0.3}
        y={row.b - 3.2}
        width={
          row.slots[row.slots.length - 1].x +
          row.slots[row.slots.length - 1].w -
          row.slots[0].x +
          0.8
        }
        height={3.2}
        fill='url(#gl-book-foot)'
      />
    </g>
  );
};

/**
 * 빈 칸 소품(HJ, 2026-12-07) — 책이 없는 칸에 화분·항아리를 번갈아 놓는다.
 * 벽에 거는 세로 액자는 칸 안에 문짝처럼 서 보여서, 고양이는 바닥 고양이와 두 마리로 보여서 뺐다(HJ, 2026-12-07).
 * 책이 적은 서재는 빈 칸이 대부분이라 쓸쓸해 보였다. 소품이 있으면 "덜 찬 책장"이 아니라 "꾸민 책장"이 된다.
 * 지금은 방에 쓰는 소품 그림을 줄여 재사용한다(12일 GPT 그림이 오면 선반용 소품으로 바꾼다).
 * 칸 순서로 소품을 정해서 새로고침해도 같은 자리에 같은 소품이 있다.
 */
const SHELF_DECOR = [
  { id: 'plant', ratio: 0.86, aspect: 69 / 162, at: 0.5 },
  { id: 'vase', ratio: 0.62, aspect: 30 / 41, at: 0.38 },
] as const;

const ShelfDecor = ({
  row,
  index,
  tint,
}: {
  row: ShelfFrame;
  index: number;
  tint?: string;
}) => {
  const decor = SHELF_DECOR[index % SHELF_DECOR.length];
  const part = sceneAssets.props.find((prop) => prop.id === decor.id);
  if (!part) return null;
  const h = (row.b - row.t) * decor.ratio;
  const w = h * decor.aspect;
  const x = row.l + (row.r - row.l) * decor.at - w / 2;
  const y = row.b - h;
  return (
    <g data-decor={decor.id}>
      <ellipse
        cx={x + w / 2}
        cy={row.b - 0.3}
        rx={w * 0.55}
        ry={1.4}
        fill='url(#gl-contact-wall)'
      />
      <g filter={tint}>
        <ImagePart part={{ src: part.src, x, y, w, h }} />
      </g>
    </g>
  );
};

/**
 * 취향 소품 자리 — 책 줄 끝에 남은 틈(폭 12 이상)이 먼저, 그다음 빈 칸.
 * 책 옆에 소품을 세워 두는 게 실제 책장 꾸미기와 같아서, 책이 많은 서재에서도 취향이 보인다.
 */
const TASTE_GAP = 12;

type TasteSpot = { cx: number; bottom: number; size: number; rowIndex: number };

const tasteSpots = (rows: ShelfRow[]): TasteSpot[] => {
  const gaps: TasteSpot[] = [];
  const empties: TasteSpot[] = [];
  rows.forEach((row, rowIndex) => {
    const height = row.b - row.t;
    if (!row.slots.length) {
      empties.push({
        cx: (row.l + row.r) / 2,
        bottom: row.b,
        size: Math.min(height * 0.62, 26),
        rowIndex,
      });
      return;
    }
    const last = row.slots[row.slots.length - 1];
    const gap = row.r - (last.x + last.w);
    if (gap >= TASTE_GAP) {
      gaps.push({
        cx: last.x + last.w + gap / 2,
        bottom: row.b,
        size: Math.min(gap * 0.95, height * 0.7, 26),
        rowIndex,
      });
    }
  });
  return [...gaps, ...empties];
};

/**
 * 탁상 달력 자리 — 책 없는 칸(위쪽부터)이 있으면 그 칸 가운데, 없으면 책 옆 빈틈 중 가장 넓은 곳.
 * 달력이 들어갈 만큼(폭 + 여유 3) 남은 곳이 없으면 null.
 */
/** 이보다 아래가 바닥인 칸(맨 아래 단)은 책상 쪽 물건에 가린다 */
const DESK_HIDES_BELOW = 540;

const calendarSpot = (
  rows: ShelfRow[]
): { cx: number; bottom: number; rowIndex: number } | null => {
  const need = DESK_CALENDAR.w + 3;
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const row = rows[i];
    if (!row.slots.length && row.b - row.t > DESK_CALENDAR.h + 2) {
      return { cx: (row.l + row.r) / 2, bottom: row.b, rowIndex: i };
    }
  }
  const gaps = rows
    .map((row, rowIndex) => {
      const last = row.slots.at(-1);
      const start = last ? last.x + last.w : row.l;
      return { row, rowIndex, start, gap: row.r - start };
    })
    .filter(
      ({ row, gap }) => gap >= need && row.b - row.t > DESK_CALENDAR.h + 2
    )
    // 맨 아래 칸은 책상·스탠드·사람에 가려서 뒤로 미룬다
    .sort(
      (a, b) =>
        Number(a.row.b > DESK_HIDES_BELOW) -
          Number(b.row.b > DESK_HIDES_BELOW) || b.gap - a.gap
    );
  const best = gaps[0];
  return best
    ? {
        cx: best.row.r - 2 - DESK_CALENDAR.w / 2,
        bottom: best.row.b,
        rowIndex: best.rowIndex,
      }
    : null;
};

/** 책이 한 권도 없는 칸에는 소품을 — 탁상 달력이 먼저 한 자리, 다음 취향 소품, 남는 칸은 화분·항아리 */
const EmptyShelfDecor = ({
  rows,
  tastes,
  tint,
  calendar,
  deskCalendar,
}: {
  rows: ShelfRow[];
  tastes: TasteId[];
  tint?: string;
  calendar?: CalendarMonth | null;
  /** calendarSpot 결과 — 장면에서 한 번 구해 벽걸이 달력을 그릴지도 함께 정한다 */
  deskCalendar?: ReturnType<typeof calendarSpot>;
}) => {
  const spots = tasteSpots(rows)
    .filter((spot) => spot.rowIndex !== deskCalendar?.rowIndex)
    .slice(0, tastes.length);
  const tasteRows = new Set(spots.map((spot) => spot.rowIndex));
  if (deskCalendar) tasteRows.add(deskCalendar.rowIndex);
  return (
    <g data-layer='shelf-decor'>
      {rows.map((row, i) =>
        row.slots.length === 0 && !tasteRows.has(i) ? (
          <ShelfDecor
            key={`${row.label}-${i}`}
            row={row}
            index={i}
            tint={tint}
          />
        ) : null
      )}
      {calendar && deskCalendar && (
        <DeskCalendar
          calendar={calendar}
          cx={deskCalendar.cx}
          bottom={deskCalendar.bottom}
        />
      )}
      {spots.map((spot, i) => (
        <TasteProp
          key={tastes[i]}
          id={tastes[i]}
          cx={spot.cx}
          bottom={spot.bottom}
          size={spot.size}
        />
      ))}
    </g>
  );
};

/**
 * 인생책 강조(HJ, 2026-12-07) — 표지가 앞을 보는 책(5점·인생책) 위에 그림 조명을 달고 빛을 내린다.
 * 조명 기구는 방 빛(색 막)을 함께 받고, 빛 번짐은 색 막 위에 그려 밤에 더 또렷하다.
 */
const coverSlots = (rows: ShelfRow[]) =>
  rows.flatMap((row) =>
    row.slots
      .filter((slot) => slot.book.kind === 'cover')
      .map((slot) => ({ row, slot }))
  );

const PictureLights = ({ rows }: { rows: ShelfRow[] }) => (
  <g data-layer='picture-lights' pointerEvents='none'>
    {coverSlots(rows).map(({ row, slot }) => {
      const cx = slot.x + slot.w / 2;
      return (
        <g key={`${slot.book.id}-${slot.x}`}>
          <rect x={cx - 0.5} y={row.t} width={1} height={2.2} fill='#8a6a3c' />
          <rect
            x={cx - slot.w * 0.32}
            y={row.t + 2}
            width={slot.w * 0.64}
            height={1.5}
            rx={0.75}
            fill='#c9a466'
          />
        </g>
      );
    })}
  </g>
);

const PictureLightGlow = ({
  rows,
  strength,
}: {
  rows: ShelfRow[];
  strength: number;
}) => (
  <g
    data-layer='picture-light-glow'
    pointerEvents='none'
    style={{ mixBlendMode: 'screen' }}
    opacity={strength}
  >
    {coverSlots(rows).map(({ row, slot }) => (
      <ellipse
        key={`${slot.book.id}-${slot.x}`}
        cx={slot.x + slot.w / 2}
        cy={row.t + 3 + slot.h * 0.42}
        rx={slot.w * 0.78}
        ry={slot.h * 0.62}
        fill='url(#gl-picture-light)'
      />
    ))}
  </g>
);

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

/** 창가 벽 선반 판(나무 판 그림 + 아래 그늘) */
const Ledge = ({ row }: { row: ShelfRow }) => {
  const l = row.l - 3;
  const r = row.r + 3;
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

const ShadowDefs = () => {
  const desk = sceneAssets.props.find((part) => part.id === 'desk')!;
  const x = (fraction: number) => desk.x + desk.w * fraction;
  const top = desk.y + 1;
  const front = desk.y + 9.8;
  return (
    <defs>
      <radialGradient id='gl-contact-desk'>
        <stop stopColor='#735746' stopOpacity={0.54} />
        <stop offset='1' stopColor='#735746' stopOpacity={0} />
      </radialGradient>
      <radialGradient id='gl-contact-floor'>
        <stop stopColor='#263f62' stopOpacity={0.46} />
        <stop offset='1' stopColor='#263f62' stopOpacity={0} />
      </radialGradient>
      <radialGradient id='gl-contact-wall'>
        <stop stopColor='#726570' stopOpacity={0.35} />
        <stop offset='1' stopColor='#726570' stopOpacity={0} />
      </radialGradient>
      {/* 책상 윗면 — 책상 위 그림자가 책상 밖으로 번지지 않게 자른다 */}
      <clipPath id='gl-desk-surface'>
        <path
          d={`M${x(0.06)} ${top}H${x(0.94)}L${x(0.99)} ${front}H${x(0.005)}Z`}
        />
      </clipPath>
      <radialGradient
        id='gl-picture-light'
        cx='0.5'
        cy='0.5'
        r='0.5'
        fx='0.5'
        fy='0.12'
      >
        <stop stopColor='#ffe3b0' stopOpacity={0.6} />
        <stop offset='.5' stopColor='#ffd59a' stopOpacity={0.25} />
        <stop offset='1' stopColor='#ffd59a' stopOpacity={0} />
      </radialGradient>
      {/* 책장 칸 안쪽 그늘(CompartmentShade) */}
      <linearGradient id='gl-shade-top' x1='0' y1='0' x2='0' y2='1'>
        <stop stopColor='#0f2236' stopOpacity={0.55} />
        <stop offset='0.35' stopColor='#0f2236' stopOpacity={0.22} />
        <stop offset='1' stopColor='#0f2236' stopOpacity={0} />
      </linearGradient>
      <linearGradient id='gl-shade-left' x1='0' y1='0' x2='1' y2='0'>
        <stop stopColor='#0f2236' stopOpacity={0.36} />
        <stop offset='1' stopColor='#0f2236' stopOpacity={0} />
      </linearGradient>
      <linearGradient id='gl-shade-right' x1='1' y1='0' x2='0' y2='0'>
        <stop stopColor='#0f2236' stopOpacity={0.3} />
        <stop offset='1' stopColor='#0f2236' stopOpacity={0} />
      </linearGradient>
      {/* 책 한 권의 입체감(Volume) */}
      <linearGradient id='gl-book-spine-round' x1='0' y1='0' x2='1' y2='0'>
        <stop stopColor='#000' stopOpacity={0.26} />
        <stop offset='0.18' stopColor='#000' stopOpacity={0.04} />
        <stop offset='0.45' stopColor='#fff' stopOpacity={0.06} />
        <stop offset='0.8' stopColor='#000' stopOpacity={0.04} />
        <stop offset='1' stopColor='#000' stopOpacity={0.3} />
      </linearGradient>
      <linearGradient id='gl-book-cover-edge' x1='0' y1='0' x2='1' y2='0'>
        <stop stopColor='#000' stopOpacity={0.12} />
        <stop offset='0.04' stopColor='#000' stopOpacity={0} />
        <stop offset='0.93' stopColor='#000' stopOpacity={0} />
        <stop offset='1' stopColor='#000' stopOpacity={0.2} />
      </linearGradient>
      <linearGradient id='gl-book-foot' x1='0' y1='0' x2='0' y2='1'>
        <stop stopColor='#0f2236' stopOpacity={0} />
        <stop offset='1' stopColor='#0f2236' stopOpacity={0.3} />
      </linearGradient>
      {/* 시계 숫자의 흰 빛 — 숫자를 흐리게 한 겹 깔고 그 위에 또렷한 숫자 */}
      <filter id='gl-clock-glow' x='-20%' y='-60%' width='140%' height='220%'>
        <feGaussianBlur in='SourceGraphic' stdDeviation='0.55' result='blur' />
        <feMerge>
          <feMergeNode in='blur' />
          <feMergeNode in='blur' />
          <feMergeNode in='SourceGraphic' />
        </feMerge>
      </filter>
      {/* 컵 왼쪽 가장자리(그림 속 컵 몸통 x ≈ 341.3)까지만 — 밤에 다시 그린 시계 숫자가 컵 위로 나오지 않게 */}
      <clipPath id='gl-clock-behind-mug'>
        <rect x={0} y={0} width={MUG_LEFT_EDGE} height={960} />
      </clipPath>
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
const ThemeDefs = ({
  theme,
  id = 'gl-theme',
}: {
  theme: RoomTheme;
  id?: string;
}) => {
  if (isOriginalTheme(theme)) return null;
  const lift = theme.lift ?? 0;
  return (
    <defs>
      <filter
        id={id}
        x='0'
        y='0'
        width='100%'
        height='100%'
        colorInterpolationFilters='sRGB'
      >
        <feColorMatrix
          in='SourceGraphic'
          type='matrix'
          values={bluenessMatrix()}
          result='blueness'
        />
        <feComposite
          in='blueness'
          in2='SourceAlpha'
          operator='in'
          result='mask'
        />
        <feColorMatrix
          in='SourceGraphic'
          type='hueRotate'
          values={String(theme.hue)}
          result='turned'
        />
        <feColorMatrix
          in='turned'
          type='saturate'
          values={String(theme.saturate)}
          result='saturated'
        />
        <feComponentTransfer in='saturated' result='recolored'>
          <feFuncR type='linear' slope={theme.brightness} intercept={lift} />
          <feFuncG type='linear' slope={theme.brightness} intercept={lift} />
          <feFuncB
            type='linear'
            slope={theme.brightness}
            intercept={lift * 1.15}
          />
        </feComponentTransfer>
        <feComposite in='recolored' in2='mask' operator='in' result='tinted' />
        <feMerge>
          <feMergeNode in='SourceGraphic' />
          <feMergeNode in='tinted' />
        </feMerge>
      </filter>
    </defs>
  );
};

/**
 * 낮 햇빛 무늬 지우개 — 방 그림에 구워진 노란 햇빛 무늬를 주변 색으로 메운다(HJ 그림자 A안, 2026-12-07).
 * 1. "얼마나 노란가"((R+G)/2 − B)로 무늬 마스크를 만든다. 하늘빛 바닥·연보라 벽은 음수라 빠지고,
 *    크림색 벽(약 0.08)은 반쯤 걸리지만 주변도 크림색이라 메워도 같은 색이다. 무늬 가장자리가 남지 않게 마스크를 조금 부풀린다.
 * 2. 무늬를 뺀 그림을 크게 흐린다. SVG 필터는 미리 곱한 알파(premultiplied)로 흐리므로,
 *    흐린 결과의 색은 "무늬를 뺀 주변 색의 평균"이 된다(정규화 합성곱). 알파만 1로 되돌린다.
 * 3. 그 주변 색을 마스크 모양으로 얹는다. 세기(strength)로 시간대마다 얼마나 지울지 정한다.
 * 결 무늬는 사라지지만 밤 색 막 아래라 티가 거의 안 난다. 밤용 방 그림을 받으면 이 필터를 뺀다.
 */
const SunPatchDefs = ({ strength }: { strength: number }) => {
  if (strength <= 0) return null;
  return (
    <defs>
      <filter
        id='gl-sun-patches'
        x='0'
        y='0'
        width='100%'
        height='100%'
        colorInterpolationFilters='sRGB'
      >
        <feColorMatrix
          in='SourceGraphic'
          type='matrix'
          values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  5 5 -10 0 -0.35'
          result='yellowness'
        />
        <feMorphology
          in='yellowness'
          operator='dilate'
          radius='2'
          result='grown'
        />
        <feGaussianBlur in='grown' stdDeviation='1' result='soft' />
        <feComponentTransfer in='soft' result='mask'>
          <feFuncA type='linear' slope={strength} />
        </feComponentTransfer>
        <feComposite
          in='SourceGraphic'
          in2='yellowness'
          operator='out'
          result='without'
        />
        <feGaussianBlur in='without' stdDeviation='9' result='spread' />
        <feComponentTransfer in='spread' result='surround'>
          <feFuncA type='linear' slope='0' intercept='1' />
        </feComponentTransfer>
        <feComposite in='surround' in2='mask' operator='in' result='fill' />
        <feMerge>
          <feMergeNode in='SourceGraphic' />
          <feMergeNode in='fill' />
        </feMerge>
      </filter>
    </defs>
  );
};

const Wing = ({
  side,
  books,
  tint,
}: {
  side: Side;
  books: ShelfBook[];
  tint?: string;
}) => {
  const cabinet = sceneAssets.cabinets[side];
  const crop = side === 'left' ? { x: 60, w: 138 } : { x: 334, w: 143 };
  const top = sceneAssets.upper;
  const { x, w } = cabinet.rows[cabinet.rows.length - 1];
  const { rows } = allocate(wingFrames(side, { x, w }), books);
  return (
    <g data-wing={side} transform={`translate(${WING_OFFSETS[side]} 0)`}>
      <g data-wing-shelves filter={tint}>
        {cabinet.rows.map((row) => (
          <ImagePart key={row.src} part={row} />
        ))}
        <svg
          x={x}
          y={top.y}
          width={w}
          height={top.h}
          viewBox={`${crop.x} ${top.y} ${crop.w} ${top.h}`}
          preserveAspectRatio='none'
          overflow='hidden'
        >
          <ImagePart part={top} />
        </svg>
      </g>
      <g filter={tint}>
        <ImagePart part={cabinet.base} />
      </g>
      <g data-wing-books>
        {rows.map((row, i) => (
          <Volumes key={i} row={row} />
        ))}
        <EmptyShelfDecor rows={rows} tastes={[]} tint={tint} />
        {rows.map((row, i) => (
          <CompartmentShade key={i} row={row} />
        ))}
      </g>
    </g>
  );
};

/** 확장 모드의 양옆 벽·바닥 — 방 그림을 좌우로 뒤집어 잇고, 바닥 이음매는 그라디언트로 흐린다 */
const SideWalls = () => {
  const room = sceneAssets.room;
  const m = Math.max(PANORAMA_MARGIN.left, PANORAMA_MARGIN.right);
  return (
    <g data-layer='side-walls'>
      <g transform='scale(-1 1)'>
        <ImagePart part={room} />
      </g>
      <g transform={`translate(${2 * SCENE_WIDTH} 0) scale(-1 1)`}>
        <ImagePart part={room} />
      </g>
      <defs>
        <linearGradient id='gl-left-floor-blend'>
          <stop offset='.88' stopColor='white' />
          <stop offset='1' stopColor='white' stopOpacity={0} />
        </linearGradient>
        <linearGradient id='gl-right-floor-blend'>
          <stop stopColor='white' stopOpacity={0} />
          <stop offset='.18' stopColor='white' />
        </linearGradient>
        <mask
          id='gl-left-floor'
          maskUnits='userSpaceOnUse'
          x={-m}
          y={696}
          width={m}
          height={264}
        >
          <rect
            x={-m}
            y={696}
            width={m}
            height={264}
            fill='url(#gl-left-floor-blend)'
          />
        </mask>
        <mask
          id='gl-right-floor'
          maskUnits='userSpaceOnUse'
          x={SCENE_WIDTH}
          y={696}
          width={m}
          height={264}
        >
          <rect
            x={SCENE_WIDTH}
            y={696}
            width={m}
            height={264}
            fill='url(#gl-right-floor-blend)'
          />
        </mask>
      </defs>
      <g mask='url(#gl-left-floor)'>
        <ImagePart part={{ ...room, x: -423 }} />
      </g>
      <g mask='url(#gl-right-floor)'>
        <ImagePart part={{ ...room, x: 183 }} />
      </g>
    </g>
  );
};

/**
 * 탁상 디지털 시계 자리 — 책상 오른쪽, 컵 바로 뒤(장면 좌표).
 * 처음엔 옆벽에 둥근 벽시계를 걸었는데, 옆벽은 비스듬해서 정면 시계를 눌러 그린 게 어색했다(HJ, 2026-12-07).
 * 책상 위는 정면이라 원근을 흉내 낼 필요가 없다.
 * 컵 뒤에 두라는 HJ 요청(2026-12-07)으로, 오른쪽 테두리만 컵에 가리고 바닥을 컵보다 조금 위(=더 뒤)로 올렸다.
 * 숫자는 컵 왼쪽 가장자리(x ≈ 341.3) 앞에서 끝난다.
 */
/** 그림 속 컵 몸통의 왼쪽 가장자리(장면 좌표) — 시계 화면이 여기서 컵에 가린다 */
const MUG_LEFT_EDGE = 344.2; // 컵을 0.75배로 줄인 뒤(HJ 12/8)

export const DESK_CLOCK = { x: 320.5, y: 592.4, w: 22.5, h: 12 } as const;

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
 * 시계 숫자(HH:MM) — 7세그먼트로 그리고 흰 빛을 살짝 번지게 한다.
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
  // 화면 중 컵에 가리지 않고 보이는 부분의 가운데에 맞춘다(HJ, 2026-12-07).
  // 기울임(skewX -6°)은 숫자 아래쪽을 왼쪽으로 밀어서, 평균 밀림(높이 절반만큼)을 되돌려 준다.
  const screenLeft = x + 1.6;
  const screenRight = Math.min(x + w - 1.6, MUG_LEFT_EDGE);
  const slant = Math.tan((6 * Math.PI) / 180) * (DIGIT.h / 2);
  const left = (screenLeft + screenRight) / 2 - total / 2 + slant;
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
      filter='url(#gl-clock-glow)'
      fill={CLOCK_DIGIT_COLOR}
    >
      {digits.map((digit, i) => {
        const rects = segmentRects(starts[i], top);
        return (
          <g key={i} transform={`skewX(-6) translate(${top * 0.105} 0)`}>
            {(Object.keys(rects) as (keyof typeof rects)[]).map((name) => (
              <rect
                key={name}
                {...rects[name]}
                rx={DIGIT.t / 2}
                opacity={SEGMENTS_ON[digit].includes(name) ? 1 : 0.08}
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
 * 숫자는 SVG <text> 라 시각이 바뀌면 글자만 바뀐다. 밤에는 화면 빛이 조금 번진다.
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

/** 천장등 세 개(방 그림 속 자리) — 해가 지면 빛이 번진다 */
const CEILING_LIGHTS = [
  [269.5, 25],
  [269.5, 110],
  [269.5, 172.5],
] as const;

/**
 * 시간대 빛 — 방 전체에 색 막(multiply)을 덮고, 그 위에 조명 빛(screen)을 얹는다.
 * multiply 는 밝은 곳은 그 색으로 물들이고 어두운 곳은 그대로 두어 "그림이 어두워진" 느낌이 나고,
 * screen 은 반대로 밝게만 더해서 막 위에서도 등불이 켜진 것처럼 보인다.
 */
const RoomLightLayer = ({
  minutes,
  viewX,
  viewW,
  lampOn,
  glow,
}: {
  minutes: number;
  viewX: number;
  viewW: number;
  lampOn: boolean;
  glow: number;
}) => {
  const light = ROOM_LIGHT[timeOfDayAt(minutes)];
  const lamp = sceneAssets.props.find((part) => part.id === 'desk-lamp');
  return (
    <g data-layer='light' data-time={timeOfDayAt(minutes)} pointerEvents='none'>
      <defs>
        <radialGradient id='gl-warm-glow'>
          <stop stopColor='#ffd9a0' stopOpacity={0.9} />
          <stop offset='.45' stopColor='#ffc982' stopOpacity={0.35} />
          <stop offset='1' stopColor='#ffc982' stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect
        x={viewX}
        y={0}
        width={viewW}
        height={SCENE_HEIGHT}
        className='gl-fade'
        fill={light.shade?.color ?? '#ffffff'}
        opacity={light.shade?.opacity ?? 0}
        style={{ mixBlendMode: 'multiply' }}
      />
      <g
        className='gl-fade'
        style={{ mixBlendMode: 'screen' }}
        opacity={light.shade ? glow : 0}
      >
        {CEILING_LIGHTS.map(([cx, cy]) => (
          <ellipse
            key={cy}
            cx={cx}
            cy={cy + 6}
            rx={46}
            ry={26}
            fill='url(#gl-warm-glow)'
          />
        ))}
        {lampOn && lamp && (
          <>
            <ellipse
              cx={lamp.x + lamp.w / 2}
              cy={lamp.y + 14}
              rx={20}
              ry={14}
              fill='url(#gl-warm-glow)'
            />
            {/* 갓 아래로 책상 위에 떨어지는 빛 */}
            <ellipse
              cx={lamp.x + lamp.w / 2 + 14}
              cy={lamp.y + lamp.h}
              rx={62}
              ry={16}
              fill='url(#gl-warm-glow)'
              opacity={0.85}
            />
          </>
        )}
      </g>
    </g>
  );
};

/**
 * 아이맥 화면 자리(장면 좌표) — 그림 속 파란 바탕화면 영역을 재서 옮겼다(이미지 1094×922 중 x 28~1066, y 26~610).
 */
const IMAC_SCREEN = { x: 232.4, y: 527, w: 86.3, h: 48.5 } as const;

/**
 * 밤의 아이맥 화면 빛(HJ, 2026-12-07) — 화면은 스스로 빛나서 방 색 막을 받지 않아야 한다.
 * 1. 색 막 위에 화면 부분만 다시 그린다. 아바타 머리·어깨가 화면 앞에 있으므로
 *    아바타 실루엣을 검게 만든 마스크로 그 부분은 빼서, 사람은 여전히 화면 "앞"에 있다.
 * 2. 화면 둘레 벽과 책상에 차가운 빛이 번진다(screen 합성).
 */
const ImacGlow = ({
  computer,
  avatarPart,
  glow,
  level = 1,
}: {
  computer: ScenePart;
  avatarPart: ScenePart | undefined;
  glow: number;
  /** 화면이 켜진 정도(0~1) — 돌려보기 시작에 서서히 켜진다 */
  level?: number;
}) => {
  const { x, y, w, h } = IMAC_SCREEN;
  return (
    <g data-layer='imac-glow' pointerEvents='none'>
      <defs>
        <clipPath id='gl-imac-screen'>
          <rect x={x} y={y} width={w} height={h} rx={0.8} />
        </clipPath>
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
          {avatarPart && (
            <g filter='url(#gl-silhouette)'>
              <ImagePart part={avatarPart} />
            </g>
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
        <g
          clipPath='url(#gl-imac-screen)'
          opacity={(0.35 + 0.55 * glow) * level}
        >
          <ImagePart part={computer} />
        </g>
        {level < 1 && (
          // 꺼진 화면 — 그림 속 파란 바탕화면을 검게 덮는다(켜질수록 옅어진다)
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={0.8}
            fill='#0b1022'
            opacity={0.92 * (1 - level)}
          />
        )}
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
  screenOn,
  lampOn,
  glow,
}: {
  avatarPart: ScenePart;
  screenOn: boolean;
  lampOn: boolean;
  glow: number;
}) => {
  const { x, y, w } = avatarPart;
  const fadeTop = y;
  const fadeBottom = y + 95;
  return (
    <g data-layer='avatar-rim' pointerEvents='none'>
      <defs>
        <filter id='gl-rim-edge' x='-5%' y='-5%' width='110%' height='110%'>
          <feMorphology
            in='SourceAlpha'
            operator='erode'
            radius='1.4'
            result='inner'
          />
          <feComposite
            in='SourceAlpha'
            in2='inner'
            operator='out'
            result='edge'
          />
          <feGaussianBlur in='edge' stdDeviation='0.45' result='soft' />
          <feFlood floodColor='#e4efff' />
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
        {screenOn && (
          <g filter='url(#gl-rim-edge)' opacity={glow}>
            <ImagePart part={avatarPart} />
          </g>
        )}
        {lampOn && (
          <g mask='url(#gl-rim-lamp-mask)'>
            <g filter='url(#gl-rim-fill)' opacity={0.32 * glow}>
              <ImagePart part={avatarPart} />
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
  avatar,
  props,
  background,
  backgroundTimed = false,
  avatarSrc,
  wings,
  propPositions,
  label,
  minutes,
  lampLevel = 1,
  showClock,
  theme = ORIGINAL_THEME,
  card,
  tastes = [],
  propThemes,
  season,
  rainy = false,
  newYear,
  profilePhoto,
  calendar,
  overlay,
  profilePhotoStyle = 'frame',
  freshBookIds,
  deskBooks,
  children,
  onBookClick,
}: LibrarySceneProps) => {
  const tint = isOriginalTheme(theme) ? undefined : 'url(#gl-theme)';
  const tintOf = (id: string) => {
    const own = propThemes?.[id];
    if (!own) return tint;
    return isOriginalTheme(own) ? undefined : `url(#gl-theme-${id})`;
  };
  const light = ROOM_LIGHT[timeOfDayAt(minutes)];
  const lampGlow = light.lampGlow * lampLevel;
  const overcast = season === 'summer' && rainy;
  // 장마철엔 해가 없으니 낮에도 햇빛 무늬를 다 지운다
  const sunErase = overcast ? 1 : light.sunPatches;
  const unsun = sunErase > 0 ? 'url(#gl-sun-patches)' : undefined;
  const { stage } = plan;
  // 책장 왼쪽이 3단 이상이면 벽걸이 달력 자리(창 왼쪽 벽)가 책장 뒤로 가려진다 → 책장 위 탁상 달력으로
  // 칸에 자리가 하나도 없으면(책이 꽉 참) 벽걸이 달력을 그대로 둔다
  const deskCalendar =
    calendar && (stage.left ?? 0) >= 3
      ? calendarSpot([...plan.wall, ...plan.upper])
      : null;
  const calendarOnShelf = !!deskCalendar;
  const wide = Boolean(wings);
  const parts = sceneAssets;
  const sides: Side[] = ['left', 'right'];
  const storageParts = sides
    .filter((side) => stage[side])
    .map((side) => parts.cabinets[side].base);
  const shelfRows = sides.flatMap((side) =>
    parts.cabinets[side].rows.slice(0, stage[side] ?? 0)
  );
  const avatarPart =
    avatar === 'none'
      ? undefined
      : {
          ...parts.avatars[avatar],
          src: avatarSrc ?? parts.avatars[avatar].src,
        };
  const visibleProps = parts.props
    .filter((part) => isPropVisible(part, props))
    .map((part) => placeProp(part, propPositions?.[part.id]));
  const rug = visibleProps.find((part) => part.id === 'rug');
  const standing = visibleProps.filter((part) => part !== rug);
  const deskVisible = props.desk !== false;
  const mugPart = standing.find((part) => part.id === 'mug');
  const computerPart = standing.find((part) => part.id === 'computer');
  const lampOn = standing.some((part) => part.id === 'desk-lamp');
  const floorLamp = standing.find((part) => part.id === 'floor-lamp');
  const mugVisible = !!mugPart;
  // 책상 위에 읽는 중 책이 쌓이면 컵은 그 더미 맨 위로 올라간다(HJ 12/8)
  const mugLift =
    deskBooks && deskVisible ? stackHeight(deskStackOf(deskBooks.reading)) : 0;
  const liftedMug =
    mugPart && mugLift > 0
      ? // 컵 그림의 둥근 밑면이 책 위에 떠 보여서(HJ 12/8) 2만큼 내려 앉히고 책 윗면 아래는 잘라 낸다
        { ...mugPart, x: DESK_STACK_CX - 8, y: mugPart.y - mugLift + 2 }
      : undefined;
  // 책 더미 윗면 — 컵 그림은 여기까지만 보인다
  const stackTopY = mugPart ? mugPart.y + mugPart.h - mugLift : 0;
  const clockOnDesk = showClock && deskVisible;
  const floorShadowParts: (ScenePart | undefined)[] = [
    ...storageParts,
    ...standing,
    avatarPart,
    ...(wide
      ? sides.map((side) => {
          const base = parts.cabinets[side].base;
          return {
            ...base,
            id: `extension-${side}`,
            x: base.x + WING_OFFSETS[side],
          };
        })
      : []),
  ];

  const viewX = wide ? -PANORAMA_MARGIN.left : 0;
  const viewW = wide ? PANORAMA_WIDTH : SCENE_WIDTH;

  return (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      viewBox={`${viewX} 0 ${viewW} ${SCENE_HEIGHT}`}
      role='img'
      aria-label={label}
      // 그늘·빛 막이 책 위에 덮여 있어서, 장면 전체는 눌리지 않게 하고 책(data-book-id)만 다시 눌리게 한다
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        pointerEvents: onBookClick ? 'none' : undefined,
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
      <ShadowDefs />
      <ThemeDefs theme={theme} />
      {Object.entries(propThemes ?? {}).map(([id, propTheme]) => (
        <ThemeDefs key={id} theme={propTheme} id={`gl-theme-${id}`} />
      ))}
      <SunPatchDefs strength={sunErase} />
      <defs>
        <clipPath id='gl-room-floor'>
          <rect x={viewX} y={695} width={viewW} height={265} />
        </clipPath>
      </defs>
      {wide && (
        <g filter={tint}>
          <g filter={unsun}>
            <SideWalls />
          </g>
        </g>
      )}
      <g data-layer='room'>
        <g filter={tint}>
          <g filter={unsun}>
            <ImagePart part={parts.room} />
          </g>
        </g>
        <g clipPath='url(#gl-window-panes)'>
          <CrossfadeWindow src={background} />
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
          {overcast && <RainyWindowHaze />}
          {season && (
            <WindowWeather
              key={`${season}-${overcast}`}
              season={season}
              rainy={overcast}
              dark={Boolean(light.shade)}
            />
          )}
          {newYear && (
            <g className='gl-season-in'>
              <NewYearWriting year={newYear} />
            </g>
          )}
        </g>
      </g>
      {calendar && !calendarOnShelf && <WallCalendar calendar={calendar} />}
      {profilePhoto &&
        (profilePhotoStyle === 'cd' ? (
          <WallCd src={profilePhoto} />
        ) : (
          <WallPhoto src={profilePhoto} />
        ))}
      {wings &&
        sides.map((side) => (
          <Wing key={side} side={side} books={wings[side]} tint={tint} />
        ))}
      <g data-layer='storage' filter={tint}>
        {storageParts.map((part) => (
          <g key={part.id} className={freshBookIds ? 'gl-appear' : undefined}>
            <ImagePart part={part} />
          </g>
        ))}
      </g>
      <g data-layer='shelves' filter={tint}>
        {/* 돌려보기 중 책장이 자라면 새 칸이 서서히 나타난다 */}
        {shelfRows.map((part) => (
          <g key={part.src} className={freshBookIds ? 'gl-appear' : undefined}>
            <ImagePart part={part} />
          </g>
        ))}
        {stage.upper && (
          <g className={freshBookIds ? 'gl-appear' : undefined}>
            <ImagePart part={parts.upper} />
          </g>
        )}
      </g>
      <g data-layer='wall-books'>
        {/* 새로 꽂힌 책은 앞에서 살짝 크게 빛나며 나타났다가 칸 안으로 쏙 들어간다(1년 돌려보기, HJ 12/8 자연스럽게).
            움직임 줄이기 설정이면 그냥 나타난다 */}
        <style>{`
          @keyframes gl-book-in { 0% { transform: translateY(-2px) scale(1.14); opacity: 0; filter: brightness(1.3) } 45% { opacity: 1 } 100% { transform: none; opacity: 1; filter: none } }
          .gl-book-fresh { transform-box: fill-box; transform-origin: 50% 100%; animation: gl-book-in 0.9s cubic-bezier(.2,.8,.2,1) both; }
          .gl-appear { animation: gl-season-fade 0.9s ease-out both; }
          .gl-fade { transition: opacity 1.2s ease, fill 1.2s ease; }
          @keyframes gl-cat-in { from { opacity: 0 } to { opacity: 1 } }
          [data-prop='cat'] { animation: gl-cat-in 0.9s ease-out both; }
          @keyframes gl-season-fade { from { opacity: 0 } to { opacity: 1 } }
          .gl-season-in { animation: gl-season-fade 1s ease-out both; }
          @media (prefers-reduced-motion: reduce) { .gl-book-fresh, [data-prop='cat'], .gl-season-in, .gl-appear { animation: none; } .gl-fade { transition: none; } }
        `}</style>
        {[...plan.wall, ...plan.upper].map((row) => (
          <Volumes key={row.label} row={row} freshBookIds={freshBookIds} />
        ))}
      </g>
      {!stage.ledges && (
        <EmptyShelfDecor
          rows={[...plan.wall, ...plan.upper]}
          tastes={tastes}
          tint={tint}
          calendar={calendarOnShelf ? calendar : null}
          deskCalendar={deskCalendar}
        />
      )}
      <PictureLights rows={[...plan.wall, ...plan.upper]} />
      {!stage.ledges && (
        <g data-layer='compartment-shade'>
          {[...plan.wall, ...plan.upper].map((row) => (
            <CompartmentShade key={row.label} row={row} />
          ))}
        </g>
      )}
      <g data-layer='ledges'>
        {stage.ledges &&
          plan.wall.map((row) => <Ledge key={row.label} row={row} />)}
      </g>
      <g data-layer='rug'>
        {rug && (
          <g data-prop='rug' clipPath='url(#gl-room-floor)'>
            <ContactShadow part={rug} surface='floor' />
            <g filter={tintOf('rug')}>
              <ImagePart part={rug} />
            </g>
          </g>
        )}
      </g>
      <g data-layer='floor-shadows' clipPath='url(#gl-room-floor)'>
        {floorShadowParts.map((part, i) => (
          <ContactShadow key={part?.id ?? i} part={part} surface='floor' />
        ))}
      </g>
      <g data-layer='props'>
        {standing.map((part) => (
          // 고양이는 자리를 옮기면 새로 그려(key 가 바뀜) 서서히 나타난다
          <g
            key={part.id === 'cat' ? `cat-${part.src}-${part.x}` : part.id}
            data-prop={part.id}
          >
            {/* 시계는 컵 바로 뒤 — 컵보다 먼저 그려야 컵이 시계 오른쪽 끝을 가린다 */}
            {part.id === 'mug' && clockOnDesk && (
              <DeskClock minutes={minutes} glow={lampGlow} />
            )}
            {part.id === 'mug' && liftedMug ? null : (
              <>
                <ContactShadow part={part} surface='wall' />
                {deskVisible && part.shadow?.surface === 'desk' && (
                  <g clipPath='url(#gl-desk-surface)'>
                    <ContactShadow part={part} surface='desk' />
                  </g>
                )}
                <g filter={tintOf(part.id)}>
                  <g
                    transform={
                      part.flip
                        ? `translate(${2 * part.x + part.w} 0) scale(-1 1)`
                        : undefined
                    }
                  >
                    <ImagePart part={part} />
                  </g>
                </g>
              </>
            )}
          </g>
        ))}
      </g>
      {/* 컵을 끈 작업 모드 등에서는 컵 자리 없이 시계만 */}
      {showClock && deskVisible && !mugVisible && (
        <g data-layer='clock'>
          <DeskClock minutes={minutes} glow={lampGlow} />
        </g>
      )}
      {season && <SeasonProp season={season} />}
      {deskBooks && (
        <DeskBooks
          reading={deskBooks.reading}
          wanted={deskBooks.wanted}
          deskVisible={deskVisible}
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
            cy={stackTopY + 0.2}
            rx={8.5}
            ry={1.1}
            fill='#2c3e55'
            opacity={0.35}
          />
          <g filter={tintOf('mug')} clipPath='url(#gl-mug-on-books)'>
            <ImagePart part={liftedMug} />
          </g>
        </g>
      )}

      {children}
      {props.ereader && deskVisible && <EReader />}
      {/* 아바타 스웨터도 테마 색을 따른다(HJ, 2026-12-07) — 머리·헤드폰·바지는 파랗지 않아 그대로 */}
      <g data-layer='avatar' filter={tint}>
        {avatarPart && <ImagePart part={avatarPart} />}
      </g>
      {season === 'winter' && avatarPart && <ChairBlanket {...avatarPart} />}
      {season && (
        <SeasonTint
          season={season}
          rainy={overcast}
          viewX={viewX}
          viewW={viewW}
          height={SCENE_HEIGHT}
        />
      )}
      <RoomLightLayer
        minutes={minutes}
        viewX={viewX}
        viewW={viewW}
        lampOn={lampOn}
        glow={lampGlow}
      />
      {floorLamp && (
        // 플로어 램프 = 독서등(HJ 12/8) — 저녁·밤엔 갓에서 의자·사람 쪽으로 비스듬히 빛이 떨어진다.
        // 아치형 독서등 그림이 오기 전까지 빛만 코드로 기울인다(색 막 위에 그려 어두울수록 또렷).
        // 늘 그려 두고 낮엔 투명하게 — 밤이 되면 서서히 켜진다
        <g className='gl-fade' opacity={light.shade ? 1 : 0}>
          <FloorLampGlow
            lamp={floorLamp}
            strength={(0.55 + 0.4 * light.lampGlow) * lampLevel}
          />
        </g>
      )}
      {season === 'winter' && (
        <WinterLights glow={light.shade ? 0.5 + 0.5 * light.lampGlow : 0} />
      )}
      <PictureLightGlow
        rows={[...plan.wall, ...plan.upper]}
        strength={light.shade ? (0.45 + 0.5 * light.lampGlow) * lampLevel : 0.3}
      />
      {/* 밤빛(사람 테두리·아이맥 화면·시계 숫자) — 늘 그려 두고 낮엔 투명하게, 시간대가 바뀌면 서서히 */}
      <g className='gl-fade' opacity={light.shade ? 1 : 0}>
        {avatarPart && (
          <AvatarRim
            avatarPart={avatarPart}
            screenOn={!!computerPart}
            lampOn={lampOn}
            glow={lampGlow}
          />
        )}
        {computerPart && (
          <ImacGlow
            computer={computerPart}
            avatarPart={avatarPart}
            glow={lampGlow}
            level={lampLevel}
          />
        )}
        {showClock && deskVisible && (
          // 컵을 다시 그리면 컵만 밤빛을 안 받아 튀므로, 숫자를 컵 왼쪽 가장자리에서 잘라 "컵 뒤" 를 지킨다
          <g
            data-layer='clock-glow'
            clipPath={mugPart ? 'url(#gl-clock-behind-mug)' : undefined}
          >
            <ClockDigits minutes={minutes} />
          </g>
        )}
      </g>
      {overlay}
      {card && !wide && <ShareCard card={card} />}
    </svg>
  );
};
