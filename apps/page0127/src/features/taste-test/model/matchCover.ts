import type { BookOption } from '@/entities/taste-test';

/** global_books 에서 읽는 열 */
export type CoverRow = {
  title: string;
  author: string | null;
  cover_image: string | null;
  provider_item_id: string | null;
};

/** 띄어쓰기·문장부호 무시 — "총 균 쇠" = "총, 균, 쇠", "어서 오세요, 휴남동…" */
const squash = (value: string) =>
  value.replace(/[\s\p{P}]+/gu, '').toLowerCase();

/**
 * 테스트 책 하나에 맞는 global_books 줄 고르기.
 *
 * 판본(리커버·개정판)마다 ISBN 이 달라 제목으로 찾는다. 띄어쓰기는 무시하고("어린 왕자" = "어린왕자"),
 * 제목이 이 책 제목으로 시작해야 하고(부제·판 표시는 뒤에 붙는다), 저자에 저자 이름이 들어가야 한다
 * (같은 제목 다른 책 거르기). 표지가 있는 줄만, 여럿이면 제목이 가장 짧은(원래 판에 가까운) 줄.
 */
export const matchCoverRow = (
  book: Pick<BookOption, 'title' | 'author'>,
  rows: readonly CoverRow[]
): CoverRow | null => {
  const title = squash(book.title);
  const author = squash(book.author);
  const hits = rows.filter(
    (row) =>
      (row.cover_image || row.provider_item_id) &&
      squash(row.title).startsWith(title) &&
      squash(row.author ?? '').includes(author)
  );
  return (
    hits.sort((a, b) => squash(a.title).length - squash(b.title).length)[0] ??
    null
  );
};
