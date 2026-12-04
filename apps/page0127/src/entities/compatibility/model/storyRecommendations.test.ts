import { describe, expect, it } from 'vitest';

import { pickShareableRecommendations } from './storyRecommendations';

const ME = 'me';
const TARGET = 'target';
const directions = [
  { from: TARGET, to: ME },
  { from: ME, to: TARGET },
];

const rec = (from: string, to: string, title: string) => ({
  from_user_id: from,
  to_user_id: to,
  title,
});

describe('pickShareableRecommendations', () => {
  it('방향마다 앞에서 첫 공개 책 한 권 — 상대 → 나 먼저', () => {
    const recs = [
      rec(ME, TARGET, '내 책 1'),
      rec(TARGET, ME, '상대 책 1'),
      rec(TARGET, ME, '상대 책 2'),
    ];
    const publicBooks = [
      { user_id: ME, title: '내 책 1' },
      { user_id: TARGET, title: '상대 책 1' },
      { user_id: TARGET, title: '상대 책 2' },
    ];

    expect(
      pickShareableRecommendations(recs, publicBooks, directions).map(
        (r) => r.title
      )
    ).toEqual(['상대 책 1', '내 책 1']);
  });

  it('비공개 책은 건너뛰고 다음 공개 책을 고른다', () => {
    const recs = [rec(ME, TARGET, '비공개 책'), rec(ME, TARGET, '공개 책')];
    const publicBooks = [{ user_id: ME, title: '공개 책' }];

    expect(
      pickShareableRecommendations(recs, publicBooks, directions).map(
        (r) => r.title
      )
    ).toEqual(['공개 책']);
  });

  it('제목이 같아도 추천한 사람의 책이 아니면 공개로 보지 않는다', () => {
    const recs = [rec(ME, TARGET, '같은 제목')];
    const publicBooks = [{ user_id: TARGET, title: '같은 제목' }];

    expect(pickShareableRecommendations(recs, publicBooks, directions)).toEqual(
      []
    );
  });
});
