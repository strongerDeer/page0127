import { TASTE_ANALYSIS_MIN_BOOKS as goal } from '@/entities/taste-analysis/model/analysisGate';

export type ShelfBook = {
  id: string;
  title: string;
  cover_image: string | null;
};
export type ReaderShelf = {
  books: ShelfBook[];
  rated: number;
  reading: ShelfBook | null;
  toRate: ShelfBook | null;
  hasBooks: boolean;
  result: {
    personality_type: string;
    headline?: string | null;
    created_at: string;
  } | null;
};

export const signupPath = '/login?redirect=%2Fbooks%2Fadd';

export function nextStep(username: string | null, shelf: ReaderShelf | null) {
  const library = '/' + username;
  const intro =
    '완독한 책 ' + goal + '권에 평가를 남기면 AI가 내 독서 취향을 분석해요.';
  if (!username)
    return { description: intro, label: '내 서재 만들기', href: signupPath };
  if (!shelf)
    return {
      description: '내 서재에서 책과 독서 기록을 확인해 보세요.',
      label: '내 서재 가기',
      href: library,
    };
  if (shelf.result)
    return {
      description: '읽은 책과 함께 내 취향이 어떻게 달라졌는지 살펴보세요.',
      label: '내 분석 결과 보기',
      href: '/dashboard/taste-analysis',
    };
  if (shelf.rated >= goal)
    return {
      description:
        '평가한 완독 책이 모였어요. 내 서재에서 취향 분석을 시작해 보세요.',
      label: '내 서재에서 분석하기',
      href: library,
    };
  if (shelf.toRate)
    return {
      description:
        '완독한 책 ' +
        (goal - shelf.rated) +
        '권에 더 평가를 남기면 내 취향을 분석할 수 있어요.',
      label: '완독한 책 평가하기',
      href: library + '/' + shelf.toRate.id,
    };
  if (shelf.reading)
    return {
      description:
        '『' +
        shelf.reading.title +
        '』을 읽으며 기억하고 싶은 문장을 남겨 보세요.',
      label: '읽는 책 기록하기',
      href: library + '/' + shelf.reading.id,
    };
  return {
    description: shelf.hasBooks
      ? intro
      : '첫 책을 꽂아 보세요. 읽은 책과 마음에 남은 문장을 함께 모을 수 있어요.',
    label: shelf.hasBooks ? '책 등록하기' : '첫 책 등록하기',
    href: '/books/add',
  };
}

export function pickCovers(
  primary: ShelfBook[],
  more: ShelfBook[],
  limit = goal
) {
  const seen = new Set<string>();
  return [...primary, ...more]
    .filter((book) => {
      if (!book.cover_image || seen.has(book.id) || seen.has(book.cover_image))
        return false;
      seen.add(book.id);
      seen.add(book.cover_image);
      return true;
    })
    .slice(0, limit);
}
