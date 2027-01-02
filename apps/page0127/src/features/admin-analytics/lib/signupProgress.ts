import { type DateRange, toUtcBounds } from '@/shared/lib/admin/dateRange';

export type CompletedProfile = { id: string; onboarded_at: string };
export type SavedBook = { user_id: string; created_at: string };
export type SignupProgress = { completed: number; firstBook: number | null };

// 가입 완료일 기준. 기간 이전부터 가입을 진행 중이던 회원도 완료한 기간에 한 번만 센다.
// 먼저 저장한 책이 있으면 나중에 추가한 책을 '첫 책'으로 바꾸지 않는다.
export function signupProgress(
  profiles: CompletedProfile[],
  books: SavedBook[] | null,
  range: DateRange
): SignupProgress {
  const { gte, lt } = toUtcBounds(range);
  const start = Date.parse(gte);
  const end = Date.parse(lt);
  const completed = new Map<string, number>();
  for (const profile of profiles) {
    const at = Date.parse(profile.onboarded_at);
    if (at >= start && at < end) completed.set(profile.id, at);
  }
  if (!books) return { completed: completed.size, firstBook: null };
  const earliest = new Map<string, number>();
  for (const book of books) {
    if (!completed.has(book.user_id)) continue;
    const at = Date.parse(book.created_at);
    earliest.set(
      book.user_id,
      Math.min(earliest.get(book.user_id) ?? Infinity, at)
    );
  }
  let firstBook = 0;
  for (const [id, at] of earliest) {
    if (at >= completed.get(id)! && at < end) firstBook++;
  }
  return { completed: completed.size, firstBook };
}
