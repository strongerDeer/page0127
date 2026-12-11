import type { ReactNode } from 'react';

export const RoomSunlight = ({
  id,
  strength,
  walnut,
  area,
}: {
  id: string;
  strength: number;
  walnut: boolean;
  area: ReactNode;
}) => {
  const warm = walnut ? '#ffda9b' : '#fff0ca';
  const shade = walnut ? '#392217' : '#344354';
  const warmFill = `url(#${id}-warm)`;
  return (
    <g
      data-room-sunlight=''
      className='gl-fade'
      opacity={strength}
      pointerEvents='none'
      aria-hidden='true'
    >
      <defs>
        <clipPath id={`${id}-surfaces`}>{area}</clipPath>
        <radialGradient id={`${id}-warm`}>
          <stop stopColor={warm} stopOpacity={0.58} />
          <stop offset={0.44} stopColor={warm} stopOpacity={0.34} />
          <stop offset={0.74} stopColor={warm} stopOpacity={0.13} />
          <stop offset={1} stopColor={warm} stopOpacity={0} />
        </radialGradient>
        <linearGradient
          id={`${id}-shade`}
          gradientUnits='userSpaceOnUse'
          x1={250}
          x2={530}
          y1={0}
          y2={0}
        >
          <stop stopColor={shade} stopOpacity={0} />
          <stop offset={1} stopColor={shade} stopOpacity={0.07} />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}-surfaces)`}>
        <rect
          x={245}
          y={110}
          width={390}
          height={630}
          fill={`url(#${id}-shade)`}
        />
        <ellipse
          cx={34}
          cy={400}
          rx={150}
          ry={48}
          transform='rotate(-27 34 400)'
          fill={warmFill}
          opacity={0.39}
        />
        <ellipse
          cx={77}
          cy={508}
          rx={170}
          ry={50}
          transform='rotate(-25 77 508)'
          fill={warmFill}
          opacity={0.6}
        />
        <ellipse
          cx={137}
          cy={632}
          rx={176}
          ry={39}
          transform='rotate(-22 137 632)'
          fill={warmFill}
          opacity={0.78}
        />
      </g>
    </g>
  );
};
