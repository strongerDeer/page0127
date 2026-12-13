import {
  BOOK_TOPIC_ASSETS,
  TASTE_GLOBE,
  TASTE_LAPTOP,
  TASTE_WORLD_MAP,
} from '../config/sceneAssets';
import {
  TASTE_EVIDENCE,
  type TasteEvidenceId,
  type TasteId,
} from '../model/tasteProps';

const SHELF_ART = '/images/library-preview/props/taste';
const TASTE_ART: Record<TasteId, { src: string; aspect: number }> = {
  ...BOOK_TOPIC_ASSETS,
  'science-globe': TASTE_GLOBE,
  'development-laptop': TASTE_LAPTOP,
  'travel-map': TASTE_WORLD_MAP,
  candle: { src: `${SHELF_ART}/candle-v1.webp`, aspect: 58 / 320 },
  flowers: { src: `${SHELF_ART}/flowers-v1.webp`, aspect: 227 / 320 },
  frame: { src: `${SHELF_ART}/frame-v1.webp`, aspect: 281 / 320 },
  teapot: { src: `${SHELF_ART}/teapot-v1.webp`, aspect: 320 / 210 },
  flask: { src: `${SHELF_ART}/flask-v1.webp`, aspect: 220 / 320 },
  brushes: { src: `${SHELF_ART}/brushes-v1.webp`, aspect: 152 / 320 },
  trophy: { src: `${SHELF_ART}/trophy-v1.webp`, aspect: 320 / 249 },
  hourglass: { src: `${SHELF_ART}/hourglass-v1.webp`, aspect: 219 / 320 },
};

export const tastePropAspect = (id: TasteId) => TASTE_ART[id].aspect;

// 30 × 20 그림 상자에서 노트북 액정 안쪽. 베젤과 키보드는 빛을 내지 않는다.
const LAPTOP_DISPLAY =
  'M-2.25 1.1Q-2.25 .82-1.82 .82H21.75Q22.26 .82 22.26 1.32L21.72 13.86Q21.72 14.32 21.18 14.32H-1.15Q-1.7 14.32-1.72 13.86Z';

const tasteTransform = (cx: number, bottom: number, size: number) => {
  const scale = size / 20;
  return `translate(${cx - 10 * scale} ${bottom - size}) scale(${scale})`;
};

const LaptopDisplayLight = ({
  opacity,
  transform,
}: {
  opacity: number;
  transform?: string;
}) => {
  const width = 20 * TASTE_LAPTOP.aspect;
  return (
    <g
      data-layer={transform ? 'laptop-screen-emission' : 'laptop-screen-light'}
      className='gl-fade'
      opacity={opacity}
      transform={transform}
      pointerEvents='none'
      clipPath='url(#gl-laptop-display)'
    >
      <image
        href={TASTE_LAPTOP.src}
        x={10 - width / 2}
        y={0}
        width={width}
        height={20}
        style={{ filter: 'brightness(2.5) saturate(1.15)' }}
      />
      <path d={LAPTOP_DISPLAY} fill='#93d3f8' opacity={0.14} />
    </g>
  );
};

/** 방의 밤 색 막 위에서 액정에만 남는 빛. */
export const LaptopScreenEmission = ({
  cx,
  bottom,
  size,
  glow,
  off = false,
}: {
  cx: number;
  bottom: number;
  size: number;
  glow: number;
  off?: boolean;
}) => (
  off ? (
    <path
      data-layer='laptop-screen-off'
      d={LAPTOP_DISPLAY}
      transform={tasteTransform(cx, bottom, size)}
      fill='#0b1022'
      opacity={0.92}
      pointerEvents='none'
    />
  ) : (
    <LaptopDisplayLight
      transform={tasteTransform(cx, bottom, size)}
      opacity={glow * 0.38}
    />
  )
);

export const TasteProp = ({
  id,
  cx,
  bottom,
  size,
  onSelect,
  expanded,
  screenGlow = 0,
}: {
  id: TasteId;
  /** 바닥 가운데 x */
  cx: number;
  /** 바닥 y */
  bottom: number;
  /** 그림 높이(장면 좌표) */
  size: number;
  onSelect?: (id: TasteEvidenceId, opener: SVGGElement) => void;
  expanded?: boolean;
  screenGlow?: number;
}) => {
  const globe = id === 'science-globe';
  const laptop = id === 'development-laptop';
  const map = id === 'travel-map';
  const evidence = TASTE_EVIDENCE[id];
  const select = onSelect
    ? (opener: SVGGElement) => onSelect(id, opener)
    : undefined;
  const image = TASTE_ART[id];
  const width = 20 * image.aspect;
  return (
    <g
      data-taste={id}
      data-taste-action={select ? '' : undefined}
      transform={tasteTransform(cx, bottom, size)}
      role={select ? 'button' : undefined}
      aria-label={select ? evidence.title : undefined}
      aria-expanded={select ? expanded : undefined}
      aria-controls={select && expanded ? evidence.panelId : undefined}
      tabIndex={select ? 0 : undefined}
      className={
        select ? 'group/taste cursor-pointer outline-hidden' : undefined
      }
      onClick={select ? (event) => select(event.currentTarget) : undefined}
      onKeyDown={
        select
          ? (event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              select(event.currentTarget);
            }
          : undefined
      }
    >
      {select && (
        <rect
          x={10 - width / 2 - 2}
          y={-1}
          width={width + 4}
          height={22}
          rx={2}
          fill='transparent'
          pointerEvents='all'
          className='stroke-transparent stroke-1 group-focus-visible/taste:stroke-current'
        />
      )}
      {!map && (
        <ellipse
          cx={10}
          cy={19.8}
          rx={globe ? 4.7 : laptop ? 12 : Math.min(width * 0.38, 6.5)}
          ry={0.9}
          fill='#2c3e55'
          opacity={0.18}
        />
      )}
      <image
        href={image.src}
        x={10 - width / 2}
        y={0}
        width={width}
        height={20}
      />
      {laptop && (
        <>
          <defs>
            <clipPath id='gl-laptop-display'>
              <path d={LAPTOP_DISPLAY} />
            </clipPath>
          </defs>
          <LaptopDisplayLight opacity={screenGlow} />
        </>
      )}
    </g>
  );
};
