import { describe, expect, it } from 'vitest';

import { splitSpoilers } from './spoilerBlock';

describe('결말 접기 구간 나누기', () => {
  it('표시가 없으면 본문 통째로 일반 조각 하나', () => {
    expect(splitSpoilers('첫 문단\n\n둘째 문단')).toEqual([
      { spoiler: false, body: '첫 문단\n\n둘째 문단' },
    ]);
  });

  it('[[스포주의]]~[[/스포주의]] 사이만 결말 조각으로 나눈다', () => {
    const segments = splitSpoilers(
      '## 독후감\n\n[[스포주의]]\n폴의 선택\n\n둘째 문단\n[[/스포주의]]\n\n## 마치며'
    );
    expect(segments.map((s) => s.spoiler)).toEqual([false, true, false]);
    expect(segments[1].body).toContain('폴의 선택');
    expect(segments[1].body).toContain('둘째 문단');
    expect(segments[2].body).toContain('## 마치며');
  });

  it('닫는 줄이 없으면 글 끝까지 접는다', () => {
    const segments = splitSpoilers('앞\n\n  [[스포주의]]  \n\n끝까지');
    expect(segments).toHaveLength(2);
    expect(segments[1]).toEqual({ spoiler: true, body: '\n끝까지' });
  });

  it('문장 안에 섞인 표시·코드 블록 안 표시는 글자로 둔다', () => {
    const body = '여기 [[스포주의]] 있어요\n\n```\n[[스포주의]]\n```';
    expect(splitSpoilers(body)).toEqual([{ spoiler: false, body }]);
  });

  it('중첩 여는 줄·짝 없는 닫는 줄은 지우고, 빈 조각은 뺀다', () => {
    const segments = splitSpoilers(
      '[[/스포주의]]\n앞\n[[스포주의]]\n[[스포주의]]\n안\n[[/스포주의]]\n[[스포주의]]\n[[/스포주의]]'
    );
    expect(segments).toEqual([
      { spoiler: false, body: '앞' },
      { spoiler: true, body: '안' },
    ]);
  });
});
