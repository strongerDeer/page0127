import { useState } from 'react';

import { Headphones } from 'lucide-react';

import { type AvatarGender, avatarLayersFor } from '../config/sceneAssets';
import {
  AVATAR_HAIR_COLORS,
  AVATAR_HAIRSTYLES,
  AVATAR_OUTFIT_COLORS,
  AVATAR_OUTFITS,
  avatarWardrobe,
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
}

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
  const [clothing, setClothing] = useState(false);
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
      <div className='flex items-center justify-center gap-3'>
        <svg
          viewBox={clothing ? '24 48 636 920' : '120 48 470 566'}
          role='img'
          aria-label='선택한 아바타 미리보기'
          className='h-28 w-24 rounded-lg bg-accent/50'
        >
          <AvatarLayers layers={layers} tint={tint} />
        </svg>
        <div className='grid gap-2'>
          <div
            role='group'
            aria-label='꾸미기 종류'
            className='flex rounded-lg bg-sunken p-0.5'
          >
            {['헤어', '의상'].map((name, index) => (
              <button
                key={name}
                type='button'
                className='min-h-11 flex-1 rounded-md px-3 text-xs font-medium text-text-subtle aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm'
                aria-pressed={clothing === (index === 1)}
                onClick={() => setClothing(index === 1)}
              >
                {name}
              </button>
            ))}
          </div>
          <button
            type='button'
            className={option}
            aria-pressed={look.headphones}
            aria-label='헤드폰'
            onClick={() => onChange({ ...look, headphones: !look.headphones })}
          >
            <Headphones aria-hidden='true' className='size-4' />
            헤드폰 {look.headphones ? '켜짐' : '꺼짐'}
          </button>
        </div>
      </div>
      {clothing ? (
        <>
          <Choices
            label='옷차림'
            items={AVATAR_OUTFITS}
            value={look.outfit}
            choose={(outfit) => onChange({ ...look, outfit })}
          />
          <Choices
            label='의상 색상'
            items={AVATAR_OUTFIT_COLORS}
            value={look.outfitColor}
            choose={(outfitColor) => onChange({ ...look, outfitColor })}
          />
        </>
      ) : (
        <>
          <Choices
            label='헤어스타일'
            items={AVATAR_HAIRSTYLES[avatar]}
            value={look.hair[avatar]}
            choose={(id) =>
              onChange({ ...look, hair: { ...look.hair, [avatar]: id } })
            }
          />
          <Choices
            label='머리색'
            items={AVATAR_HAIR_COLORS}
            value={look.hairColor[avatar]}
            choose={(id) =>
              onChange({
                ...look,
                hairColor: { ...look.hairColor, [avatar]: id },
              })
            }
          />
        </>
      )}
    </fieldset>
  );
};
