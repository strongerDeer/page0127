import { useId } from 'react';
import { preload } from 'react-dom';

import type { ScenePart } from '../config/sceneAssets';

const deskMask =
  '/images/library-preview/furniture/blue-v2/desk-mask-v1.webp';
const walnutDesk =
  '/images/library-preview/furniture/walnut-v1/desk-detail-v2.webp';

const BLUE_FRONT = 60 / 482;
const BLUE_EDGE = 84 / 482;
const WALNUT_ART_WIDTH = 1170;
const WALNUT_ART_HEIGHT = 495;

// 브라운 그림의 상판, 앞 모서리, 다리를 블루 책상의 같은 위치에 맞춘다.
const deskSections = [
  { from: 0, to: 37, top: 0, bottom: BLUE_FRONT },
  { from: 37, to: 64, top: BLUE_FRONT, bottom: BLUE_EDGE },
  { from: 64, to: WALNUT_ART_HEIGHT, top: BLUE_EDGE, bottom: 1 },
];

export const deskFrontY = (desk: Pick<ScenePart, 'y' | 'h'>) =>
  desk.y + desk.h * BLUE_FRONT;

export const deskEdgeY = (desk: Pick<ScenePart, 'y' | 'h'>) =>
  desk.y + desk.h * BLUE_EDGE;

export const RoomDesk = ({
  part,
  walnut,
}: {
  part: ScenePart;
  walnut: boolean;
}) => {
  const id = useId();
  preload(walnutDesk, { as: 'image', fetchPriority: 'high' });
  const shape = `${id}-desk-shape`;
  const finish = `${id}-desk-finish`;
  return (
    <g data-desk-finish={walnut ? 'brown' : 'blue'}>
      <defs>
        <mask
          id={shape}
          maskUnits='userSpaceOnUse'
          x={part.x}
          y={part.y}
          width={part.w}
          height={part.h}
          style={{ maskType: 'alpha' }}
        >
          <image
            href={deskMask}
            x={part.x}
            y={part.y}
            width={part.w}
            height={part.h}
            preserveAspectRatio='none'
          />
        </mask>
        {!walnut && (
          <filter id={finish} colorInterpolationFilters='sRGB'>
            <feComponentTransfer>
              <feFuncR type='linear' slope={0.57} intercept={0.41} />
              <feFuncG type='linear' slope={0.61} intercept={0.46} />
              <feFuncB type='linear' slope={0.56} intercept={0.57} />
            </feComponentTransfer>
          </filter>
        )}
      </defs>
      <g filter={walnut ? undefined : `url(#${finish})`}>
        {deskSections.map(({ from, to, top, bottom }) => (
          <g
            key={from}
            mask={bottom <= BLUE_EDGE ? `url(#${shape})` : undefined}
          >
            <svg
              x={part.x}
              y={part.y + top * part.h}
              width={part.w}
              height={(bottom - top) * part.h}
              viewBox={`0 ${from} ${WALNUT_ART_WIDTH} ${to - from}`}
              preserveAspectRatio='none'
              overflow='hidden'
            >
              <image
                href={walnutDesk}
                width={WALNUT_ART_WIDTH}
                height={WALNUT_ART_HEIGHT}
              />
            </svg>
          </g>
        ))}
      </g>
    </g>
  );
};
