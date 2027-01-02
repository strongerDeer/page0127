import { after } from 'next/server';

export async function withHomeReadBudget<T>(
  query: Promise<T>,
  fallback: T,
  budgetMs: number
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const pending = Symbol();
  try {
    const result = await Promise.race([
      query,
      new Promise<typeof pending>((resolve) => {
        timer = setTimeout(() => resolve(pending), budgetMs);
      }),
    ]);
    if (result !== pending) return result;
    // 먼저 응답하더라도 진행 중인 조회가 다음 요청의 데이터 캐시를 채울 수 있게 한다.
    after(async () => {
      await query;
    });
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}
