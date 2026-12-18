import { type AvatarGender, avatarLayersFor } from '../config/sceneAssets';
import {
  AVATAR_HAIR_COLORS,
  AVATAR_HAIRSTYLES,
  avatarWardrobe,
  FIRST_RELEASE_HAIR_COLORS,
  FIRST_RELEASE_HAIRSTYLES,
  firstReleaseAvatarLook,
  type RoomAvatarLook,
} from '../model/roomAvatarLook';
import { AvatarLayers } from './AvatarLayers';

import type { BackgroundSeason } from '../config/backgrounds';

const option =
  'min-h-11 rounded-full border border-line px-3 text-xs text-text-body hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary';

export const RoomAvatarLookControls = ({
  avatar,
  look,
  season,
  onChange,
  disabled,
}: {
  avatar: AvatarGender;
  look: RoomAvatarLook;
  season: BackgroundSeason;
  onChange: (look: RoomAvatarLook) => void;
  disabled?: boolean;
}) => {
  const shownLook = firstReleaseAvatarLook(look);
  const { garment, tint } = avatarWardrobe(shownLook.outfit, season, shownLook.outfitColor);
  const hairstyles = AVATAR_HAIRSTYLES[avatar].filter(
    ({ id }) => FIRST_RELEASE_HAIRSTYLES[avatar].includes(id)
  );
  const hairColors = AVATAR_HAIR_COLORS.filter(
    ({ id }) => FIRST_RELEASE_HAIR_COLORS.includes(id)
  );
  const layers = avatarLayersFor(
    { x: 0, y: 0, w: 660, h: 1392 },
    avatar,
    garment,
    shownLook.hair[avatar],
    shownLook.hairColor[avatar],
    shownLook.headphones
  );
  return (
    <fieldset className='grid min-w-0 gap-3' disabled={disabled}>
      <legend className='mb-2 text-sm font-semibold text-text-strong'>
        아바타 꾸미기
      </legend>
      <svg
        viewBox='120 69 470 545'
        role='img'
        aria-label='선택한 아바타 미리보기'
        className='mx-auto h-28 rounded-lg bg-accent/50'
      >
        <AvatarLayers layers={layers} tint={tint} />
      </svg>
      <div>
        <p className='mb-1.5 text-xs font-medium text-text-subtle'>
          헤어스타일
        </p>
        <div
          role='group'
          aria-label='헤어스타일'
          className='flex flex-wrap gap-1.5'
        >
          {hairstyles.map(({ id, label }) => (
            <button
              type='button'
              className={option}
              key={id}
              aria-pressed={shownLook.hair[avatar] === id}
              onClick={() => {
                if (id !== shownLook.hair[avatar]) {
                  onChange({ ...look, hair: { ...look.hair, [avatar]: id } });
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className='mb-1.5 text-xs font-medium text-text-subtle'>헤어 컬러</p>
        <div
          role='group'
          aria-label='헤어 컬러'
          className='flex flex-wrap gap-1.5'
        >
          {hairColors.map(({ id, label, swatch }) => (
            <button
              type='button'
              className={`${option} inline-flex items-center gap-1.5`}
              key={id}
              aria-pressed={shownLook.hairColor[avatar] === id}
              onClick={() => {
                if (id !== shownLook.hairColor[avatar]) {
                  onChange({
                    ...look,
                    hairColor: { ...look.hairColor, [avatar]: id },
                  });
                }
              }}
            >
              <span
                aria-hidden='true'
                className='size-3 rounded-full border border-line'
                style={{ backgroundColor: swatch }}
              />
              {label}
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  );
};
