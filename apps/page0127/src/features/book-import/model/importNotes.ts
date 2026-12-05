const MEMO_MAX_LENGTH = 10_000; // book_memos 의 char_length 제약

export const normalizeImportMemo = (value: string): string | null => {
  if (!value.trim()) return null;
  // PostgreSQL 의 문자 수에 맞추고 이모지의 중간에서 자르지 않는다.
  return value.length > MEMO_MAX_LENGTH
    ? Array.from(value).slice(0, MEMO_MAX_LENGTH).join('')
    : value;
};

export const normalizeImportTags = (values: string[]): string[] | null => {
  const tags = Array.from(
    new Set(values.map((tag) => tag.trim()).filter(Boolean))
  );
  return tags.length ? tags : null;
};
