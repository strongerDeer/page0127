import { renderOg } from '@/shared/lib/og/render';
import {
  OBJECT_TOP,
  STAGE_CENTER,
  STAGE_HEIGHT,
  StageCard,
  StageCrop,
  StageSlogan,
} from '@/shared/lib/og/StageCard';
import { OG_COLORS, OG_SIZE } from '@/shared/lib/og/theme';

import { moments, momentsTitle } from '@/entities/reader-bingo/moments';

export const alt = momentsTitle + ' | page0127.';
export const size = OG_SIZE;
export const contentType = 'image/png';

const CELL = 91;
const GAP = 8;
const PADDING = 13;
const BOARD_SIZE = 4 * CELL + 3 * GAP + 2 * PADDING;
const STAMP_CENTER_Y = (OBJECT_TOP + STAGE_HEIGHT) / 2;
// Labels can change by edition. Use the same icons and quiet lines for the copy.
const lines = [34, 40, 38, 30, 42, 35, 37, 31, 33, 30, 38, 34, 35, 30, 41, 31];

const Tile = ({ row, col }: { row: number; col: number }) => {
  const index = row * 4 + col;
  const won = row === col;
  const color = won ? OG_COLORS.paper : OG_COLORS.brand;
  const bar = won ? '#bfd9f9' : '#bacbe0';
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: CELL,
        height: CELL,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderRadius: 11,
        flexShrink: 0,
        background: won ? OG_COLORS.brand : '#f3f6fb',
      }}
    >
      <svg
        viewBox='0 0 24 24'
        width='24'
        height='24'
        fill='none'
        stroke={color}
        strokeWidth={2}
        strokeLinecap='round'
        strokeLinejoin='round'
      >
        <path d={moments[index].icon} />
      </svg>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 5,
        }}
      >
        <div
          style={{
            display: 'flex',
            width: lines[index],
            height: 3,
            borderRadius: 2,
            background: bar,
          }}
        />
        <div
          style={{
            display: 'flex',
            width: lines[index] - 8,
            height: 3,
            borderRadius: 2,
            background: bar,
          }}
        />
      </div>
    </div>
  );
};

const Board = () => (
  <div
    style={{
      position: 'absolute',
      left: STAGE_CENTER - BOARD_SIZE / 2,
      top: OBJECT_TOP,
      width: BOARD_SIZE,
      height: BOARD_SIZE,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      gap: GAP,
      padding: PADDING,
      borderRadius: 18,
      background: OG_COLORS.paper,
    }}
  >
    {Array.from({ length: 4 }, (_, row) => (
      <div key={row} style={{ display: 'flex', gap: GAP }}>
        {Array.from({ length: 4 }, (_, col) => (
          <Tile key={col} row={row} col={col} />
        ))}
      </div>
    ))}
  </div>
);

// Layer the lettering to keep the outline legible at link-preview size.
const STROKE = 4.5;
const strokeOffsets = Array.from({ length: 16 }, (_, index) => {
  const angle = (Math.PI * 2 * index) / 16;
  return [Math.cos(angle) * STROKE, Math.sin(angle) * STROKE];
});
const wordStyle = {
  position: 'absolute',
  width: 288,
  height: 90,
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  fontSize: 70,
  fontWeight: 800,
  letterSpacing: -2.2,
  lineHeight: 1,
} as const;

const Stamp = () => (
  <div
    style={{
      position: 'absolute',
      left: STAGE_CENTER - 144,
      top: STAMP_CENTER_Y - 45,
      width: 288,
      height: 90,
      display: 'flex',
      transform: 'rotate(-8deg)',
    }}
  >
    {strokeOffsets.map(([x, y], i) => (
      <div
        key={i}
        style={{ ...wordStyle, left: x, top: y + 2, color: OG_COLORS.ink }}
      >
        BINGO!
      </div>
    ))}
    <div style={{ ...wordStyle, left: 0, top: 0, color: OG_COLORS.mint }}>
      BINGO!
    </div>
  </div>
);

const Image = () =>
  renderOg(
    <StageCard cta='빙고 해 보기'>
      <StageSlogan lines={['16칸 중 몇 개가', '내 얘기일까요?']} />
      <StageCrop>
        <Board />
        <Stamp />
      </StageCrop>
    </StageCard>
  );

export default Image;
