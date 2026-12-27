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
        primitiveUnits='objectBoundingBox'
        colorInterpolationFilters='sRGB'
      >
        <feColorMatrix
          in='SourceGraphic'
          type='matrix'
          values={bluenessMatrix(theme.maskGain)}
          x='0%'
          y='0%'
          width='100%'
          height='62%'
          result='blueness'
        />
        <feComposite
          in='SourceGraphic'
          in2='blueness'
          operator='out'
          result='original'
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
        <feComposite in='recolored' in2='blueness' operator='in' result='tinted' />
        <feComposite in='original' in2='tinted' operator='arithmetic' k2='1' k3='1' />
      </filter>
    </defs>
  );
};
