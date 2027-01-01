import { expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { libraryTaste } from './libraryTaste';

import type { PublicTasteHistoryItem } from '@/entities/taste-analysis/types';

const latest: PublicTasteHistoryItem = {
  id: 'result',
  created_at: '2026-11-29',
  personality_type: '유형',
  analyzed_books_count: null,
  headline: '한 줄',
  liked_topics: ['소설', '역사', '과학', '여행'],
};
const evidence = (book_id: string, ...topics: string[]) => ({
  book_id,
  title: '저장 당시 제목',
  reason: '분석 내용',
  cover_image: null,
  topics,
});

it('태그별로 공개 완독 책 한 권씩 최대 세 권을 고르고 재독은 한 번만 보여준다', () => {
  const shelf = ['a', 'b', 'c', 'd', 'e'].map((id) =>
    createTestBook({ id, isbn: id === 'c' ? 'a' : id })
  );
  const result = libraryTaste(
    {
      ...latest,
      evidence: [
        evidence('a', '소설'),
        evidence('b', '소설'),
        evidence('c', '역사'),
        evidence('d', '역사'),
        evidence('e', '과학'),
      ],
    },
    'user-id',
    shelf
  );
  expect(result?.topics).toEqual(['소설', '역사', '과학']);
  expect(result?.books.map((b) => b.id)).toEqual(['a', 'd', 'e']);
});

it('비공개·가림·다른 사람·삭제·미완독 책은 제외하고 제목으로 대체하지 않는다', () => {
  const shelf = [
    createTestBook({ is_public: false }),
    createTestBook({ is_masked: true }),
    createTestBook({ user_id: 'other' }),
    createTestBook({ status: 'reading' }),
    createTestBook({ status: 'want_to_read' }),
    createTestBook({ title: '저장 당시 제목' }),
  ];
  const result = libraryTaste(
    {
      ...latest,
      evidence: [
        ...shelf.slice(0, -1).map((b) => evidence(b.id)),
        evidence('deleted'),
      ],
    },
    'user-id',
    shelf
  );
  expect(result?.books).toEqual([]);
});

it('주제 없는 근거도 분석 순으로 남기고 근거 없는 옛 분석에 임의로 책을 채우지 않는다', () => {
  const shelf = [createTestBook({ id: 'a' }), createTestBook({ id: 'b' })];
  const result = libraryTaste(
    { ...latest, evidence: [evidence('b'), evidence('a')] },
    'user-id',
    shelf
  );
  expect(result?.books.map((b) => b.id)).toEqual(['b', 'a']);
  expect(libraryTaste(latest, 'user-id', shelf)?.books).toEqual([]);
  expect(libraryTaste(undefined, 'user-id', shelf)).toBeNull();
});
