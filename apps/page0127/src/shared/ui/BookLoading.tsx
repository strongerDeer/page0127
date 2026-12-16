import { cn } from '@repo/ui';

import styles from './BookLoading.module.css';

export const BookLoading = ({
  label,
  className,
  delayed = false,
  iconOnly = false,
}: {
  label: string;
  className?: string;
  delayed?: boolean;
  iconOnly?: boolean;
}) => (
  <p
    role='status'
    className={cn(
      'flex items-center justify-center gap-2 text-sm text-text-subtle',
      delayed && styles.delayed,
      className
    )}
  >
    <span aria-hidden='true' className={styles.shelf}>
      <span />
      <span />
      <span />
    </span>
    <span className={iconOnly ? 'sr-only' : undefined}>{label}</span>
  </p>
);
