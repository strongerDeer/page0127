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
  'min-h-9 rounded-full border border-line px-3 text-xs text-text-body hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary';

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
  const { garment, tint } = avatarWardrobe(look.outfit, season, look.outfitColor);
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
          {AVATAR_HAIRSTYLES[avatar].map(({ id, label }) => (
            <button
              type='button'
              className={option}
              key={id}
              aria-pressed={look.hair[avatar] === id}
              onClick={() =>
                onChange({ ...look, hair: { ...look.hair, [avatar]: id } })
              }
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
          {AVATAR_HAIR_COLORS.map(({ id, label, swatch }) => (
            <button
              type='button'
              className={`${option} inline-flex items-center gap-1.5`}
              key={id}
              aria-pressed={look.hairColor[avatar] === id}
              onClick={() =>
                onChange({
                  ...look,
                  hairColor: { ...look.hairColor, [avatar]: id },
                })
              }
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
      <div>
        <p className='mb-1.5 text-xs font-medium text-text-subtle'>의상</p>
        <div role='group' aria-label='의상' className='flex flex-wrap gap-1.5'>
          {AVATAR_OUTFITS.map(({ id, label }) => (
            <button
              type='button'
              className={option}
              key={id}
              aria-pressed={look.outfit === id}
              onClick={() => onChange({ ...look, outfit: id })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className='mb-1.5 text-xs font-medium text-text-subtle'>의상 색상</p>
        <div role='group' aria-label='의상 색상' className='flex flex-wrap gap-1.5'>
          {AVATAR_OUTFIT_COLORS.map((color) => (
            <button
              type='button'
              className={`${option} inline-flex items-center gap-1.5`}
              key={color.id}
              aria-pressed={look.outfitColor === color.id}
              onClick={() => onChange({ ...look, outfitColor: color.id })}
            >
              {'swatch' in color && (
                <span
                  aria-hidden='true'
                  className='size-3 rounded-full border border-line'
                  style={{ backgroundColor: color.swatch }}
                />
              )}
              {color.label}
            </button>
          ))}
        </div>
      </div>
      <label className='flex items-center gap-2 text-sm text-text-body'>
        <input
          type='checkbox'
          checked={look.headphones}
          className='size-4'
          onChange={({ target }) =>
            onChange({ ...look, headphones: target.checked })
          }
        />
        헤드셋 착용
      </label>
    </fieldset>
  );
};
