import { after } from 'next/server';

const COVER_BUDGET_MS = 500;

export async function withHomeCoverBudget<T>(
  query: Promise<T>,
  fallback: T
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const pending = Symbol();
  try {
    const result = await Promise.race([
      query,
      new Promise<typeof pending>((resolve) => {
        timer = setTimeout(() => resolve(pending), COVER_BUDGET_MS);
      }),
    ]);
    if (result !== pending) return result;
    // 첫 방문의 DB 응답으로 다음 요청의 테마 캐시는 채울 수 있다.
    after(async () => {
      await query;
    });
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}
