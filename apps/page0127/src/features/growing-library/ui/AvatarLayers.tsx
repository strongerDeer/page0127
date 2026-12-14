import { useId } from 'react';

import { AvatarOutfitTint } from './AvatarOutfitTint';

import type { AvatarLayer } from '../config/sceneAssets';
import type { RoomTheme } from '../model/roomTheme';

export const AvatarLayers = ({
  layers,
  tint,
}: {
  layers: readonly AvatarLayer[];
  tint?: RoomTheme;
}) => {
  const id = useId();
  const outfitTint = `${id}-outfit-tint`;

  return (
    <>
      {tint && <AvatarOutfitTint id={outfitTint} theme={tint} />}
      {layers.map(({ kind, part }) => (
        <g
          key={kind}
          data-avatar-layer={kind}
          filter={kind === 'outfit' && tint ? `url(#${outfitTint})` : undefined}
        >
          <image
            href={part.src}
            x={part.x}
            y={part.y}
            width={part.w}
            height={part.h}
            preserveAspectRatio='none'
          />
        </g>
      ))}
    </>
  );
};
