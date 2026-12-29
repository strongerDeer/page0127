import {
  cn,
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from '@repo/ui';

import type { ComponentProps } from 'react';

type RoomSelectProps = ComponentProps<typeof SelectTrigger> &
  Pick<ComponentProps<typeof Select>, 'value' | 'onValueChange'> & {
    placeholder?: string;
  };

export const RoomSelect = ({
  children,
  className,
  disabled,
  onValueChange,
  placeholder,
  value,
  ...triggerProps
}: RoomSelectProps) => (
  <Select value={value} onValueChange={onValueChange} disabled={disabled}>
    <SelectTrigger {...triggerProps} className={cn('bg-card', className)}>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent align='start'>{children}</SelectContent>
  </Select>
);
