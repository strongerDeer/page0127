'use client';

import { useState } from 'react';

import { WINDOW_PANES, WINDOW_VIEW } from '../config/backgrounds';
import {
  sceneAssets,
  type ScenePart,
  type ShadowSurface,
} from '../config/sceneAssets';
import { isPropVisible, type PropVisibility } from '../model/props';
import {
  allocate,
  type RoomPlan,
  type ShelfBook,
  type ShelfRow,
  type ShelfSlot,
  type Side,
  wingFrames,
} from '../model/shelfLayout';
import { formatClock, ROOM_LIGHT, timeOfDayAt } from '../model/timeOfDay';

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

export type AvatarChoice = 'woman' | 'man' | 'none';

export type LibrarySceneProps = {
  plan: RoomPlan;
  avatar: AvatarChoice;
  props: PropVisibility;
  /** 창밖 배경 그림 주소 */
  background: string;
  /** 양옆 확장(가로로 밀어 보는 서재) — 각 쪽에 꽂을 책 */
  wings?: Record<Side, ShelfBook[]>;
  /** 확장 모드에서 옮겨 둔 소품 자리 */
  propPositions?: Record<string, { x: number }>;
  label: string;
  /** 서울 기준 자정부터 몇 분 — 빛(새벽·낮·저녁·밤)과 시계 바늘이 여기서 정해진다 */
  minutes: number;
  /** 책상 위 탁상 디지털 시계를 놓을지(책상을 끄면 같이 사라진다) */
  showClock: boolean;
};

/** 확장 모드에서 장면 양옆으로 늘리는 폭(장면 좌표) */
export const PANORAMA_MARGIN = 170;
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
      preserveAspectRatio='xMidYMax meet'
      onError={() =>
        setSrc((current) =>
          current !== book.fallbackArt ? (book.fallbackArt ?? null) : null
        )
      }
    />
  );
};

const Volume = ({ slot }: { slot: ShelfSlot }) => (
  <g data-book={slot.book.demo ? 'demo' : 'real'}>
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
  </g>
);

const Volumes = ({ row }: { row: ShelfRow }) => {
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
        <Volume key={`${slot.book.id}-${i}`} slot={slot} />
      ))}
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
const Wing = ({ side, books }: { side: Side; books: ShelfBook[] }) => {
  const cabinet = sceneAssets.cabinets[side];
  const crop = side === 'left' ? { x: 60, w: 138 } : { x: 334, w: 143 };
  const top = sceneAssets.upper;
  const { x, w } = cabinet.rows[cabinet.rows.length - 1];
  const { rows } = allocate(wingFrames(side, { x, w }), books);
  return (
    <g data-wing={side} transform={`translate(${WING_OFFSETS[side]} 0)`}>
      <g data-wing-shelves>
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
      <ImagePart part={cabinet.base} />
      <g data-wing-books>
        {rows.map((row, i) => (
          <Volumes key={i} row={row} />
        ))}
      </g>
    </g>
  );
};

/** 확장 모드의 양옆 벽·바닥 — 방 그림을 좌우로 뒤집어 잇고, 바닥 이음매는 그라디언트로 흐린다 */
const SideWalls = () => {
  const room = sceneAssets.room;
  const m = PANORAMA_MARGIN;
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
 * 탁상 디지털 시계 자리 — 책상 오른쪽, 컵 왼쪽(장면 좌표).
 * 처음엔 옆벽에 둥근 벽시계를 걸었는데, 옆벽은 비스듬해서 정면 시계를 눌러 그린 게 어색했다(HJ, 2026-12-07).
 * 책상 위는 정면이라 원근을 흉내 낼 필요가 없다.
 */
export const DESK_CLOCK = { x: 319.5, y: 593.6, w: 22.5, h: 12 } as const;

/** 시계 숫자 — 밤에는 색 막 위에 한 번 더 그려 LED 처럼 빛나 보이게 한다 */
const ClockDigits = ({
  minutes,
  testId,
}: {
  minutes: number;
  testId?: string;
}) => {
  const { x, y, w, h } = DESK_CLOCK;
  return (
    <text
      data-testid={testId}
      x={x + w / 2}
      y={y + h / 2 + 0.2}
      textAnchor='middle'
      dominantBaseline='middle'
      fontFamily='ui-monospace, SFMono-Regular, Menlo, monospace'
      fontSize={5.6}
      fontWeight={600}
      letterSpacing={0.15}
      fill='#ffb46b'
    >
      {formatClock(minutes)}
    </text>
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
          fill='#ffb46b'
          opacity={0.18 * glow}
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
}: {
  minutes: number;
  viewX: number;
  viewW: number;
  lampOn: boolean;
}) => {
  const light = ROOM_LIGHT[timeOfDayAt(minutes)];
  if (!light.shade) return null;
  const glow = light.lampGlow;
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
        fill={light.shade.color}
        opacity={light.shade.opacity}
        style={{ mixBlendMode: 'multiply' }}
      />
      <g style={{ mixBlendMode: 'screen' }} opacity={glow}>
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

export const LibraryScene = ({
  plan,
  avatar,
  props,
  background,
  wings,
  propPositions,
  label,
  minutes,
  showClock,
}: LibrarySceneProps) => {
  const light = ROOM_LIGHT[timeOfDayAt(minutes)];
  const { stage } = plan;
  const wide = Boolean(wings);
  const parts = sceneAssets;
  const sides: Side[] = ['left', 'right'];
  const storageParts = sides
    .filter((side) => stage[side])
    .map((side) => parts.cabinets[side].base);
  const shelfRows = sides.flatMap((side) =>
    parts.cabinets[side].rows.slice(0, stage[side] ?? 0)
  );
  const avatarPart = avatar === 'none' ? undefined : parts.avatars[avatar];
  const visibleProps = parts.props
    .filter((part) => isPropVisible(part, props))
    .map((part) =>
      propPositions?.[part.id] ? { ...part, ...propPositions[part.id] } : part
    );
  const rug = visibleProps.find((part) => part.id === 'rug');
  const standing = visibleProps.filter((part) => part !== rug);
  const deskVisible = props.desk !== false;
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

  const viewX = wide ? -PANORAMA_MARGIN : 0;
  const viewW = wide ? SCENE_WIDTH + 2 * PANORAMA_MARGIN : SCENE_WIDTH;

  return (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      viewBox={`${viewX} 0 ${viewW} ${SCENE_HEIGHT}`}
      role='img'
      aria-label={label}
      style={{ display: 'block', width: '100%', height: '100%' }}
    >
      <ShadowDefs />
      <defs>
        <clipPath id='gl-room-floor'>
          <rect x={viewX} y={695} width={viewW} height={265} />
        </clipPath>
      </defs>
      {wide && <SideWalls />}
      <g data-layer='room'>
        <ImagePart part={parts.room} />
        <g clipPath='url(#gl-window-panes)'>
          <ImagePart
            part={{ src: background, ...WINDOW_VIEW }}
            preserve='xMidYMid slice'
          />
          {light.windowShade && (
            <rect
              x={WINDOW_VIEW.x}
              y={WINDOW_VIEW.y}
              width={WINDOW_VIEW.w}
              height={WINDOW_VIEW.h}
              fill={light.windowShade.color}
              opacity={light.windowShade.opacity}
              style={{ mixBlendMode: 'multiply' }}
            />
          )}
        </g>
      </g>
      {wings &&
        sides.map((side) => (
          <Wing key={side} side={side} books={wings[side]} />
        ))}
      <g data-layer='storage'>
        {storageParts.map((part) => (
          <ImagePart key={part.id} part={part} />
        ))}
      </g>
      <g data-layer='shelves'>
        {shelfRows.map((part) => (
          <ImagePart key={part.src} part={part} />
        ))}
        {stage.upper && <ImagePart part={parts.upper} />}
      </g>
      <g data-layer='wall-books'>
        {[...plan.wall, ...plan.upper].map((row) => (
          <Volumes key={row.label} row={row} />
        ))}
      </g>
      <g data-layer='ledges'>
        {stage.ledges &&
          plan.wall.map((row) => <Ledge key={row.label} row={row} />)}
      </g>
      <g data-layer='rug'>
        {rug && (
          <g data-prop='rug' clipPath='url(#gl-room-floor)'>
            <ContactShadow part={rug} surface='floor' />
            <ImagePart part={rug} />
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
          <g key={part.id} data-prop={part.id}>
            <ContactShadow part={part} surface='wall' />
            {deskVisible && part.shadow?.surface === 'desk' && (
              <g clipPath='url(#gl-desk-surface)'>
                <ContactShadow part={part} surface='desk' />
              </g>
            )}
            <ImagePart part={part} />
          </g>
        ))}
      </g>
      <g data-layer='clock'>
        {showClock && deskVisible && (
          <DeskClock minutes={minutes} glow={light.lampGlow} />
        )}
      </g>
      <g data-layer='avatar'>{avatarPart && <ImagePart part={avatarPart} />}</g>
      <RoomLightLayer
        minutes={minutes}
        viewX={viewX}
        viewW={viewW}
        lampOn={visibleProps.some((part) => part.id === 'desk-lamp')}
      />
      {showClock && deskVisible && light.shade && (
        <g data-layer='clock-glow'>
          <ClockDigits minutes={minutes} />
        </g>
      )}
    </svg>
  );
};
