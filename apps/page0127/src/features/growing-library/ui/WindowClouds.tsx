import { WINDOW_VIEW } from '../config/backgrounds';
import {
  MINUTES_PER_DAY,
  normalizeMinutes,
  type TimeOfDay,
} from '../model/timeOfDay';

import type { CSSProperties } from 'react';

const CLOUD_ART = '/images/library-preview/backgrounds/clouds';

const CLOUDS = [
  { id: 'haze', art: 'stratus-band', y: 391, w: 24, h: 6, speed: 0.12, phase: 0.48, opacity: 0.67, depth: 'far' },
  { id: 'wisp', art: 'stratocumulus-taper', y: 366, w: 39, h: 9, speed: 0.16, phase: 0.28, opacity: 0.77, depth: 'far' },
  { id: 'puffs', art: 'cumulus-small', y: 342, w: 25, h: 7, speed: 0.2, phase: 0.72, opacity: 0.78, depth: 'far' },
  { id: 'feather', art: 'cirrus-feathers', y: 352, w: 29, h: 7, speed: 0.23, phase: 0.53, opacity: 0.69, depth: 'middle' },
  { id: 'bank', art: 'cumulus-wide', y: 373, w: 35, h: 16, speed: 0.27, phase: 0.76, opacity: 0.85, depth: 'middle' },
  { id: 'cumulus', art: 'cumulus-tower', y: 324, w: 48, h: 35, speed: 0.46, phase: 0.73, opacity: 0.96, depth: 'near' },
  { id: 'streak', art: 'cirrus-streaks', y: 323, w: 38, h: 6, speed: 0.38, phase: 0.25, opacity: 0.87, depth: 'near' },
] as const;

const CLOUD_TONE: Record<TimeOfDay, CSSProperties['filter']> = {
  dawn: undefined,
  day: undefined,
  dusk: 'brightness(0.6) saturate(0.77)',
  night: 'brightness(0.43) saturate(0.85)',
};

export const WindowClouds = ({
  minutes,
  paintedLight,
}: {
  minutes: number;
  paintedLight?: TimeOfDay;
}) => {
  const clockPhase = normalizeMinutes(minutes) / MINUTES_PER_DAY - 0.5;

  return (
    <g
      aria-hidden='true'
      className='gl-moving-sky'
      data-layer='moving-sky'
      pointerEvents='none'
      style={{ filter: paintedLight ? CLOUD_TONE[paintedLight] : undefined }}
    >
      <style>{`
        @keyframes gl-cloud-pass {
          from { transform: translateX(0); }
          to { transform: translateX(var(--gl-cloud-distance)); }
        }
        .gl-moving-sky { transition: filter 1.2s ease; }
        .gl-moving-cloud {
          transform: translateX(var(--gl-cloud-rest));
          animation: gl-cloud-pass var(--gl-cloud-duration) linear var(--gl-cloud-delay) infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .gl-moving-sky { transition: none; }
          .gl-moving-cloud { animation: none; }
        }
      `}</style>
      {CLOUDS.map(({ id, art, y, w, h, speed, phase, opacity, depth }) => {
        // The CSS loop adds elapsed time to the room's clock phase.
        // Both ends of the pass are outside the panes, so the loop has no visible jump.
        const margin = 4;
        const distance = WINDOW_VIEW.w + w + margin * 2;
        const duration = distance / speed;
        return (
          <g
            key={id}
            className='gl-moving-cloud'
            data-layer='window-cloud'
            data-cloud={depth}
            opacity={opacity}
            style={{
              '--gl-cloud-distance': `${distance}px`,
              '--gl-cloud-duration': `${duration}s`,
              '--gl-cloud-delay': `${-(1 + phase + clockPhase) * duration}s`,
              '--gl-cloud-rest': `${phase * distance}px`,
            } as CSSProperties}
          >
            <image
              href={`${CLOUD_ART}/cloud-${art}-v1.webp`}
              x={WINDOW_VIEW.x - w - margin}
              y={y}
              width={w}
              height={h}
              preserveAspectRatio='xMidYMid meet'
            />
          </g>
        );
      })}
    </g>
  );
};
