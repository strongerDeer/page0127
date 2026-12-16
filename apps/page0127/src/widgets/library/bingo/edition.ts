import { toKstDateKey } from '@/shared/lib/date';

export const firstEdition = 2027;

// A December preview is the same edition the reader will open in January.
export function bingoCalendar(at: Date) {
  const date = toKstDateKey(at);
  const currentYear = Number(date.slice(0, 4));
  const nextYear = date.slice(5, 7) === '12' ? currentYear + 1 : undefined;
  return { currentYear, nextYear };
}
