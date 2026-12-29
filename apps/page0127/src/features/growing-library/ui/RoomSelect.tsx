import { useCallback, useState } from 'react';

import {
  cn,
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from '@repo/ui';

import type { ComponentProps } from 'react';

type RoomSelectProps = Omit<ComponentProps<typeof SelectTrigger>, 'ref'> &
  Pick<
    ComponentProps<typeof Select>,
    'value' | 'onValueChange' | 'required'
  > & {
    placeholder?: string;
  };

export const RoomSelect = ({
  children,
  className,
  disabled,
  onValueChange,
  placeholder,
  required,
  value,
  ...triggerProps
}: RoomSelectProps) => {
  const [portalContainer, setPortalContainer] =
    useState<HTMLDialogElement | null>(null);
  const setTrigger = useCallback((trigger: HTMLButtonElement | null) => {
    // Native modal dialogs place the rest of the document outside the top layer.
    setPortalContainer(trigger?.closest('dialog') ?? null);
  }, []);

  return (
    <Select
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      required={required}
    >
      <SelectTrigger
        ref={setTrigger}
        {...triggerProps}
        className={cn('bg-card', className)}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent align='start' portalContainer={portalContainer}>
        {children}
      </SelectContent>
    </Select>
  );
};
