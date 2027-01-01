import {
  type Book,
  calculateReadingBalance,
  dedupeReadings,
  filterBooksByLibraryYear,
  type ReadingBalance,
} from '@/entities/book';

import { ReadingBalanceCard } from '@/features/stats/ui/ReadingBalanceCard';

type LibraryBalanceProps = { books: Book[]; aggregate?: ReadingBalance } & (
  | { year?: undefined; currentYear?: undefined }
  | { year: number; currentYear: number }
);

/** 전체는 책장에 보이는 목록(재독 병합 완료), 연도별은 해마다 따로 재독을 합친다. */
export const LibraryBalance = ({
  books,
  aggregate,
  year,
  currentYear,
}: LibraryBalanceProps) => {
  if (aggregate)
    return <ReadingBalanceCard compact balance={aggregate} year={year} />;

  // 방문자에게 가린 책은 분야를 모른다. 주인의 비공개 책은 그대로 센다.
  const source = books.filter((book) => !book.is_masked);
  if (year === undefined) {
    return (
      <ReadingBalanceCard compact balance={calculateReadingBalance(source)} />
    );
  }

  const forYear = (target: number) =>
    dedupeReadings(filterBooksByLibraryYear(source, target, currentYear));
  return (
    <ReadingBalanceCard
      compact
      year={year}
      balance={calculateReadingBalance(forYear(year), forYear(year - 1))}
    />
  );
};
