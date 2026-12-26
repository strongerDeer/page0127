type Row = { id: string; created_at: string };

// 최신순 목록에서 연결 도서를 맨 앞으로 옮기면 각 책은 최대 연결 권수만큼 뒤로 이동한다.
// 전체 목록 대신 요청한 페이지 앞에 그만큼만 더 읽고, 이미 지나간 연결 도서를 보정한다.
export function storyPage<T extends Row>(
  windowBooks: T[],
  featured: T[],
  from: number,
  limit: number
) {
  const ids = new Set(featured.map((book) => book.id));
  const start = Math.max(0, from - featured.length);
  const first = windowBooks[0];
  // PostgREST UTC 타임스탬프의 소수 초 자릿수를 통일해 마이크로초까지 비교한다.
  const stamp = (s: string) =>
    s.replace(/(?:\.(\d+))?(?:Z|\+00:00)$/, (_, fraction = '') =>
      fraction.padEnd(6, '0')
    );
  const offset =
    start && first
      ? featured.filter(
          (b) =>
            stamp(b.created_at) > stamp(first.created_at) ||
            (stamp(b.created_at) === stamp(first.created_at) && b.id > first.id)
        ).length
      : 0;
  const prefix = featured.slice(from, from + limit);
  return [
    ...prefix,
    ...windowBooks
      .filter((book) => !ids.has(book.id))
      .slice(offset, offset + limit - prefix.length),
  ];
}
