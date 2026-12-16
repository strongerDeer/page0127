import { toKstDateKey } from '@/shared/lib/date';

export const firstEdition = 2027;
export const bingoYear = (at: Date) =>
  Math.max(firstEdition, Number(toKstDateKey(at).slice(0, 4)));
