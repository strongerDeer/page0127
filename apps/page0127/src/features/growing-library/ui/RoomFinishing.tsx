import type { RoomStyle } from '../model/roomStyle';

const ROOM_FINISH = {
  blue: { matte: '#b4aca0', tint: 0.016, mute: 0.045 },
  brown: { matte: '#89654b', tint: 0.03, mute: 0.1 },
} satisfies Record<RoomStyle, { matte: string; tint: number; mute: number }>;

export const RoomColorGrade = ({
  style,
  x,
  width,
  height,
}: {
  style: RoomStyle;
  x: number;
  width: number;
  height: number;
}) => {
  const { matte, tint, mute } = ROOM_FINISH[style];
  return (
    <g data-layer='room-color-grade' aria-hidden='true' pointerEvents='none'>
      <rect
        x={x}
        width={width}
        height={height}
        fill='#808080'
        opacity={mute}
        style={{ mixBlendMode: 'saturation' }}
      />
      <rect x={x} width={width} height={height} fill={matte} opacity={tint} />
    </g>
  );
};
