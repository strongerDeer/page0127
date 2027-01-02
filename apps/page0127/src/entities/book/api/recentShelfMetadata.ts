import 'server-only';

// 같은 서버에서 잠시 재사용할 공개 판형·이미지 분석값 전용.
// 원본 책 목록, 사용자 식별자, 실패 응답은 넣지 않는다.
export function recentShelfMetadata<T>() {
  const entries = new Map<string, { value: T; until: number }>();
  return {
    get(key: string) {
      const entry = entries.get(key);
      if (entry && entry.until > Date.now()) return entry.value;
      entries.delete(key);
    },
    set(key: string, value: T) {
      if (entries.size >= 2048) entries.delete(entries.keys().next().value!);
      entries.set(key, { value, until: Date.now() + 60_000 });
    },
    delete(key: string) {
      entries.delete(key);
    },
  };
}
