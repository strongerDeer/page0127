import { Button } from '@repo/ui';
import { Mars, Venus } from 'lucide-react';

import { ROOM_AVATAR_OPTIONS } from '../model/roomStyle';

import type { AvatarGender } from '../config/sceneAssets';

export type RoomAvatarSelection = {
  value: AvatarGender | null | undefined;
  pending: boolean;
  error: string;
  onSelect: (value: AvatarGender) => void;
};

const avatarIcons = { man: Mars, woman: Venus };

export const RoomAvatarPicker = ({
  value,
  pending,
  error,
  onSelect,
}: RoomAvatarSelection) => (
  <fieldset
    disabled={pending}
    className='min-w-0 space-y-1.5'
    aria-busy={pending}
  >
    <legend className='pb-2 text-sm font-semibold sm:text-base'>
      아바타를 골라주세요.
    </legend>
    <div className='grid grid-cols-2 gap-2'>
      {ROOM_AVATAR_OPTIONS.map(({ id, label }) => {
        const Icon = avatarIcons[id];
        return (
          <Button
            key={id}
            type='button'
            size='lg'
            variant='outline'
            aria-pressed={value === id}
            onClick={() => onSelect(id)}
            className='gap-1.5 rounded-full border-[#baaa95]/45 bg-white/60 text-[#293d5b] has-[>svg]:px-3 hover:bg-white hover:text-[#293d5b] aria-pressed:border-primary aria-pressed:bg-[#eaf2ff] aria-pressed:text-primary'
          >
            <Icon className='size-3.5' aria-hidden='true' />
            {label}
          </Button>
        );
      })}
    </div>
    {error && (
      <p role='alert' className='text-xs text-text-strong'>
        {error}
      </p>
    )}
  </fieldset>
);
