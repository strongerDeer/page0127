import type { RoomRewardFinish } from '../model/milestones';

const SEPIA = [
  0.393, 0.769, 0.189, 0, 0, 0.349, 0.686, 0.168, 0, 0, 0.272, 0.534, 0.131, 0,
  0, 0, 0, 0, 1, 0,
];

// WebKit does not render CSS color functions on inline SVG art.
export const RoomFinishFilter = ({
  id,
  finish,
}: {
  id: string;
  finish: RoomRewardFinish;
}) => {
  const { sepia } = finish;
  return (
    <filter id={id} colorInterpolationFilters='sRGB'>
      {finish.grayscale && <feColorMatrix type='saturate' values='0' />}
      {sepia !== undefined && (
        <feColorMatrix
          type='matrix'
          values={SEPIA.map((value, index) => {
            const identity = Number(index % 6 === 0 && index < 19);
            return identity + (value - identity) * sepia;
          }).join(' ')}
        />
      )}
      {finish.hue !== undefined && (
        <feColorMatrix type='hueRotate' values={String(finish.hue)} />
      )}
      <feColorMatrix type='saturate' values={String(finish.saturation)} />
      <feComponentTransfer>
        <feFuncR type='linear' slope={finish.brightness} />
        <feFuncG type='linear' slope={finish.brightness} />
        <feFuncB type='linear' slope={finish.brightness} />
      </feComponentTransfer>
    </filter>
  );
};
