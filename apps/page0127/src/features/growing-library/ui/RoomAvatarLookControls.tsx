import { type AvatarGender, avatarLayersFor } from '../config/sceneAssets';
import {
  avatarWardrobe,
  RELEASED_HAIR_COLORS,
  RELEASED_HAIRSTYLES,
  type RoomAvatarLook,
} from '../model/roomAvatarLook';
import { AvatarLayers } from './AvatarLayers';

import type { BackgroundSeason } from '../config/backgrounds';

const option =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line px-3 text-xs text-text-body hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary';

const Choices = <T extends string>({
  label,
  items,
  value,
  choose,
}: {
  label: string;
  items: readonly { id: T; label: string; swatch?: string }[];
  value: T;
  choose: (id: T) => void;
}) => {
  return (
    <div role='group' aria-label={label}>
      <p className='mb-1.5 text-xs font-medium text-text-subtle'>{label}</p>
      <div className='flex flex-wrap gap-1.5'>
        {items.map(({ id, label: name, swatch }) => (
          <button
            type='button'
            key={id}
            className={option}
            aria-pressed={value === id}
            onClick={() => {
              if (value !== id) choose(id);
            }}
          >
            {swatch && (
              <span
                aria-hidden='true'
                className='size-3 rounded-full border border-line'
                style={{ backgroundColor: swatch }}
              />
            )}
            {name}
          </button>
        ))}
      </div>
    </div>
  );
};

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
  const { garment, tint } = avatarWardrobe(
    look.outfit,
    season,
    look.outfitColor
  );
  const layers = avatarLayersFor(
    { x: 0, y: 0, w: 660, h: 1392 },
    avatar,
    garment,
    look.hair[avatar],
    look.hairColor[avatar],
    look.headphones
  );
  return (
    <fieldset className='grid min-w-0 gap-3' disabled={disabled}>
      <legend className='sr-only'>아바타 꾸미기</legend>
      <svg
        viewBox='120 48 470 566'
        role='img'
        aria-label='선택한 아바타 미리보기'
        className='mx-auto h-28 w-24 rounded-lg bg-accent/50'
      >
        <AvatarLayers layers={layers} tint={tint} />
      </svg>
      <Choices
        label='헤어스타일'
        items={RELEASED_HAIRSTYLES[avatar]}
        value={look.hair[avatar]}
        choose={(id) =>
          onChange({ ...look, hair: { ...look.hair, [avatar]: id } })
        }
      />
      <Choices
        label='머리색'
        items={RELEASED_HAIR_COLORS}
        value={look.hairColor[avatar]}
        choose={(id) =>
          onChange({
            ...look,
            hairColor: { ...look.hairColor, [avatar]: id },
          })
        }
      />
    </fieldset>
  );
};
