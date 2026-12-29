'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/ui';

import type { ReactNode } from 'react';

type Props<T extends string | number> = {
  label: string;
  value: T;
  options: readonly { value: T; label: ReactNode; disabled?: boolean }[];
  onValueChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
};

export const AdminSelect = <T extends string | number>({
  label,
  value,
  options,
  onValueChange,
  disabled,
  className,
}: Props<T>) => {
  return (
    <Select
      value={String(value)}
      disabled={disabled}
      onValueChange={(key) => {
        const option = options.find((item) => String(item.value) === key);
        if (option && !option.disabled) onValueChange(option.value);
      }}
    >
      <SelectTrigger
        aria-label={label}
        className={`min-w-0 max-w-full text-left text-text-strong ${className ?? ''}`}
      >
        <SelectValue>
          {options.find((item) => item.value === value)?.label}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={String(option.value)}
            disabled={option.disabled}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
