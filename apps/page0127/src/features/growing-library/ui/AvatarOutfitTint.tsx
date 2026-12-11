import {
  bluenessMatrix,
  isOriginalTheme,
  type RoomTheme,
} from '../model/roomTheme';

export const AvatarOutfitTint = ({
  theme,
  id,
}: {
  theme: RoomTheme;
  id: string;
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
