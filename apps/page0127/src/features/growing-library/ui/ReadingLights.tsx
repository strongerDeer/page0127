import { useId } from 'react';

import type { ScenePart } from '../config/sceneAssets';
import type { ShelfFrame } from '../model/shelfLayout';
import type { ReactNode } from 'react';

export const ShelfReadingLights = ({
  rows,
  continuousShelves = [],
  glow,
}: {
  rows: ShelfFrame[];
  continuousShelves?: ShelfFrame[];
  glow: number;
}) => {
  const id = useId();
  const poolId = `${id}-pool`;
  return (
    <g data-layer='shelf-reading-light' pointerEvents='none'>
      <defs>
        <radialGradient id={poolId} fy='.27'>
          <stop stopColor='#ffd39c' stopOpacity={0.37} />
          <stop offset='.58' stopColor='#ffd3a0' stopOpacity={0.19} />
          <stop offset='1' stopColor='#ffca8a' stopOpacity={0} />
        </radialGradient>
        {continuousShelves.map(({ l, t, r, b }, index) => (
          <clipPath key={index} id={`${id}-shelf-${index}`}>
            <rect x={l} y={t} width={r - l} height={b - t} />
          </clipPath>
        ))}
      </defs>
      {rows.map(({ l, t, r, b }, index) => {
        const width = r - l;
        const height = b - t;
        const center = (l + r) / 2;
        const shelf = continuousShelves.findIndex(
          (physical) => Math.abs(physical.b - b) <= 1 && center > physical.l && center < physical.r
        );
        const clip = shelf >= 0 ? `${id}-shelf-${shelf}` : `${id}-light-${index}`;
        return (
          <g key={index}>
            {shelf < 0 && (
              <clipPath id={clip}>
                <rect x={l} y={t} width={width} height={height} />
              </clipPath>
            )}
            <ellipse
              className='gl-fade'
              clipPath={`url(#${clip})`}
              cx={center}
              cy={t + height * 0.54}
              rx={width * 0.67}
              ry={height * 0.9}
              fill={`url(#${poolId})`}
              opacity={glow}
              style={{ mixBlendMode: 'screen' }}
            />
            <rect
              x={l + width * 0.18}
              y={t + 0.5}
              width={width * 0.64}
              height={1.5}
              rx={0.55}
              fill='#71533b'
            />
            <path
              className='gl-fade'
              d={`M ${l + width * 0.2} ${t + 1.7} h ${width * 0.6}`}
              stroke='#ffdaa1'
              strokeWidth={0.58}
              strokeLinecap='round'
              opacity={0.3 + glow * 0.7}
            />
          </g>
        );
      })}
    </g>
  );
};

export const deskLightGeometry = (desk: ScenePart, target?: ScenePart) => ({
  cx: target ? target.x + target.w / 2 : desk.x + desk.w / 2,
  y: target ? target.y - (target.id === 'computer' ? 12 : 36) : desk.y - 81,
  width: target?.id === 'computer' ? target.w * 1.23 : 97,
  postX: desk.x + 57,
  deskY: desk.y + 4,
});

type DeskLightGeometry = ReturnType<typeof deskLightGeometry>;

export const DeskLightFixture = ({
  layout,
  walnut,
  finish,
}: {
  layout: DeskLightGeometry;
  walnut: boolean;
  finish?: string;
}) => {
  const { cx, y, width, postX, deskY } = layout;
  const left = cx - width / 2;
  const body = walnut ? '#ddc5a5' : '#e9e5da';
  const edge = walnut ? '#977c62' : '#a99f92';
  return (
    <g filter={finish} pointerEvents='none'>
      <ellipse
        cx={postX}
        cy={deskY + 1.75}
        rx={14}
        ry={2}
        fill='#564539'
        opacity={0.21}
      />
      <path
        d={`M${postX} ${deskY} V${y + 3} Q${postX} ${y} ${postX + 3} ${y} H${left + 12}`}
        stroke={edge}
        strokeWidth={3.3}
        strokeLinecap='round'
        fill='none'
      />
      <path
        d={`M${postX - 0.6} ${deskY} V${y + 3} Q${postX - 0.6} ${y - 0.5} ${postX + 3} ${y - 0.5} H${left + 12}`}
        stroke={body}
        strokeWidth={1.65}
        strokeLinecap='round'
        fill='none'
      />
      <rect
        x={postX - 11.5}
        y={deskY - 1}
        width={23}
        height={3.2}
        rx={1.3}
        fill={edge}
      />
      <rect
        x={postX - 10.5}
        y={deskY - 1.65}
        width={21}
        height={2.15}
        rx={0.9}
        fill={body}
      />
      <rect
        x={left}
        y={y - 2}
        width={width}
        height={4.2}
        rx={1.7}
        fill={edge}
      />
      <rect
        x={left + 0.6}
        y={y - 2.3}
        width={width - 1.2}
        height={3.5}
        rx={1.45}
        fill={body}
      />
      <path
        d={`M${left + 3} ${y - 1.6}h${width - 6}`}
        stroke='#fffaf0'
        strokeOpacity={0.8}
        strokeWidth={0.65}
        strokeLinecap='round'
      />
    </g>
  );
};

export const DeskTaskLight = ({
  target,
  desk,
  layout,
  avatarSilhouette,
  glow,
}: {
  target?: ScenePart;
  desk: ScenePart;
  layout: DeskLightGeometry;
  avatarSilhouette?: ReactNode;
  glow: number;
}) => {
  const { cx, y, width, deskY } = layout;
  const maskTop = y - 4;
  const maskHeight = deskY - maskTop + 19;
  const computer = target?.id === 'computer';
  const lightY = target
    ? target.y + target.h * (computer ? 0.18 : 0.45)
    : deskY;
  const beamWidth = width * 0.39;

  return (
    <g
      data-layer='desk-task-light'
      data-task-target={target?.id ?? 'desk'}
      pointerEvents='none'
      className='gl-fade'
      opacity={glow}
    >
      <defs>
        <filter id='gl-desk-task-silhouette'>
          <feFlood floodColor='#000' />
          <feComposite in2='SourceAlpha' operator='in' />
        </filter>
        <mask
          id='gl-desk-task-clear'
          maskUnits='userSpaceOnUse'
          x={desk.x}
          y={maskTop}
          width={desk.w}
          height={maskHeight}
        >
          <rect
            x={desk.x}
            y={maskTop}
            width={desk.w}
            height={maskHeight}
            fill='#fff'
          />
          {avatarSilhouette && (
            <g filter='url(#gl-desk-task-silhouette)'>{avatarSilhouette}</g>
          )}
        </mask>
        <radialGradient id='gl-desk-task-pool'>
          <stop stopColor='#ffdfab' stopOpacity={0.59} />
          <stop offset='.48' stopColor='#ffd293' stopOpacity={0.25} />
          <stop offset='1' stopColor='#ffd293' stopOpacity={0} />
        </radialGradient>
        <filter id='gl-desk-task-penumbra' x='-12%' width='124%'>
          <feGaussianBlur stdDeviation='2.5 0.9' />
        </filter>
        <linearGradient id='gl-desk-task-down' x2='0' y2='100%'>
          <stop stopColor='#ffebc6' stopOpacity={0.33} />
          <stop offset='1' stopColor='#ffe0a8' stopOpacity={0} />
        </linearGradient>
      </defs>
      <g mask='url(#gl-desk-task-clear)' style={{ mixBlendMode: 'screen' }}>
        <path
          d={`M${cx - beamWidth} ${y + 1.5}H${cx + beamWidth}L${cx + beamWidth * 1.48} ${deskY}H${cx - beamWidth * 1.48}Z`}
          fill='url(#gl-desk-task-down)'
          filter='url(#gl-desk-task-penumbra)'
        />
        <ellipse
          cx={cx}
          cy={lightY}
          rx={computer ? width * 0.58 : width * 0.46}
          ry={computer ? 24 : 31}
          fill='url(#gl-desk-task-pool)'
          opacity={computer ? 0.53 : 0.87}
        />
        <ellipse
          cx={cx}
          cy={deskY - 1.5}
          rx={width * 0.61}
          ry={13}
          fill='url(#gl-desk-task-pool)'
        />
        <path
          d={`M${cx - beamWidth} ${y + 1.5}H${cx + beamWidth}`}
          stroke='#fff0c4'
          strokeWidth={1.55}
          strokeLinecap='round'
        />
      </g>
    </g>
  );
};
