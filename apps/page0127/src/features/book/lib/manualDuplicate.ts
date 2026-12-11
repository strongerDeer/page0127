/**
 * 직접 등록하려는 책이 이미 서재에 있는지 — 제목·저자로 본다.
 *
 * 왜 따로 필요한가: 직접 등록은 ISBN 이 없으면 저장할 때마다 `manual:무작위값` 을 받아서
 * ISBN 으로는 같은 책을 알아볼 수 없다. 같은 책을 두 번 내면 검수 요청도 두 건 쌓인다.
 * 막지는 않는다 — 재독일 수 있으니 확인 창(재독으로 담기 / 기존 책 수정)을 띄우는 데만 쓴다.
 */
type Draft = { title: string; author: string };
type Candidate = { id: string; title: string; author: string | null };

/** 비교용: 앞뒤·사이 공백, 대소문자 차이를 없앤다 */
const normalize = (value: string) =>
  value.normalize('NFC').toLowerCase().replace(/\s+/g, '');

export const findManualDuplicate = <T extends Candidate>(
  draft: Draft,
  candidates: T[]
): T | null => {
  const title = normalize(draft.title);
  const author = normalize(draft.author);
  if (!title) return null;
  return (
    candidates.find(
      (c) =>
        normalize(c.title) === title &&
        // 저자를 비워 두었으면 제목만으로 본다
        (!author || normalize(c.author ?? '') === author)
    ) ?? null
  );
};
