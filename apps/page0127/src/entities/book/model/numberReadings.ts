import type { Book } from '../types';

type Readable = Pick<
  Book,
  'id' | 'completed_date' | 'completed_year' | 'created_at'
>;

/** 남아 있는 같은 판본의 기록을 오래된 순서로 세고, 화면에는 최신순으로 돌려준다. */
export const numberReadings = <T extends Readable>(
  readings: readonly T[]
): (T & { reading_number: number })[] => {
  // 연도만 아는 완독은 그해의 날짜가 있는 기록 앞에 둔다.
  const readAt = (reading: T) =>
    Date.parse(
      reading.completed_date ??
        (reading.completed_year
          ? `${reading.completed_year}-01-01`
          : reading.created_at)
    );

  const oldestFirst = [...readings].sort(
    (a, b) =>
      readAt(a) - readAt(b) ||
      Date.parse(a.created_at) - Date.parse(b.created_at) ||
      a.id.localeCompare(b.id)
  );

  return oldestFirst
    .map((reading, index) => ({ ...reading, reading_number: index + 1 }))
    .reverse();
};
