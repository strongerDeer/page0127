import {
  BOOK_TOPIC_ASSETS,
  PLASTER_CASTS,
  SHELF_TASTE_ART,
  TASTE_GLOBE,
  TASTE_LAPTOP,
  TASTE_WORLD_MAP,
} from '../config/sceneAssets';
import {
  TASTE_EVIDENCE,
  type TasteEvidenceId,
  type TasteId,
} from '../model/tasteProps';

const TASTE_ART: Record<TasteId, { src: string; aspect: number; foot?: number }> = {
  ...BOOK_TOPIC_ASSETS,
  ...SHELF_TASTE_ART,
  'science-globe': TASTE_GLOBE,
  'development-laptop': TASTE_LAPTOP,
  'travel-map': TASTE_WORLD_MAP,
};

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

const StaticTasteProp = ({
  id,
  cx,
  bottom,
  size,
  onSelect,
  expanded,
  screenGlow = 0,
  shelfContact = false,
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
  shelfContact?: boolean;
}) => {
  const globe = id === 'science-globe';
  const laptop = id === 'development-laptop';
  const map = id === 'travel-map';
  const evidence = TASTE_EVIDENCE[id];
  const select = onSelect
    ? (opener: SVGGElement) => onSelect(id, opener)
    : undefined;
  const image = TASTE_ART[id];
  const castSet = id === 'plaster-bust' && shelfContact;
  const width = id === 'plaster-bust' && !castSet ? 20 : 20 * image.aspect;
  const compactContact = id === 'brushes';
  const contactWidth = width * (compactContact ? 0.22 : id === 'flowers' || id === 'teapot' ? 0.22 : 0.39);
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
      {shelfContact && !castSet && (
        <ellipse
          data-taste-contact=''
          cx={10}
          cy={compactContact ? 19.96 : 20.12}
          rx={contactWidth}
          ry={compactContact ? 0.42 : 0.65}
          fill='url(#gl-contact-shelf)'
          opacity={compactContact ? 1 : 0.88}
          pointerEvents='none'
        />
      )}
      {!map && !shelfContact && (
        <ellipse
          cx={10}
          cy={19.8}
          rx={globe ? 4.7 : laptop ? 12 : Math.min(width * 0.38, 6.5)}
          ry={0.9}
          fill='#2c3e55'
          opacity={0.18}
        />
      )}
      {castSet ? (
        <g data-shelf-object-group='casts'>
          {[...PLASTER_CASTS.companions, PLASTER_CASTS.david].map((name, index) => {
            const x = 10 - width / 2 + index * PLASTER_CASTS.step * 20;
            return (
              <g key={name} data-shelf-object={name}>
                <ellipse data-taste-contact='' cx={x + 10} cy={20} rx={4.5} ry={0.6} fill='url(#gl-contact-shelf)' />
                <image
                  href={`/images/library-preview/props/wing-shelf/${name}.webp`}
                  x={x}
                  y={20 * (1 - (image.foot ?? 1))}
                  width={20}
                  height={20}
                />
              </g>
            );
          })}
        </g>
      ) : (
        <image
          href={image.src}
          x={10 - width / 2}
          y={20 * (1 - (image.foot ?? (shelfContact ? 319 / 320 : 1)))}
          width={width}
          height={20}
        />
      )}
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

// SVG 미리보기와 MP4가 동일한 등장 시각과 그림 영역을 사용한다.
export const TasteProp = ({
  delay, ...props
}: Parameters<typeof StaticTasteProp>[0] & { delay?: number }) => {
  if (delay === undefined) return <StaticTasteProp {...props} />;
  const { id, size, cx, bottom } = props;
  const width = size * TASTE_ART[id].aspect;
  return (
    <g
      className='gl-book-fresh'
      style={{ animationDelay: `${delay}ms` }}
      data-arrival-delay={delay}
      data-arrival-box={[cx - width / 2 - 1, bottom - size - 1, width + 2, size + 2].join(' ')}
    >
      <StaticTasteProp {...props} />
    </g>
  );
};
