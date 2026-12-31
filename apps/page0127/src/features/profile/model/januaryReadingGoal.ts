import type { ReadingGoal } from '@/entities/profile/types';

export const isJanuaryReadingGoalVisit = (today: string, year: number) =>
  today.startsWith(String(year) + '-01-');

export const needsJanuaryReadingGoal = (
  year: number,
  profileGoal: ReadingGoal | null | undefined,
  history: ReadingGoal[] | null
) =>
  history !== null &&
  profileGoal?.year !== year &&
  !history.some((goal) => goal.year === year);

export const januaryReadingGoalKey = (userId: string, year: number) =>
  ['january-reading-goal', userId, year].join(':');

export const markJanuaryReadingGoalSeen = (
  browser: { localStorage: Pick<Storage, 'getItem' | 'setItem'> },
  key: string
) => {
  try {
    const storage = browser.localStorage;
    if (storage.getItem(key) !== null) return false;
    storage.setItem(key, '1');
    return true;
  } catch {
    // 닫은 뒤 다시 띄우지 않으려면 표시 전에 기록할 수 있어야 한다.
    return false;
  }
};
