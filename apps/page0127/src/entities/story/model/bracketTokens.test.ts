import { describe, expect, it } from 'vitest';

import { splitBracketTokens } from './bracketTokens';

describe('splitBracketTokens', () => {
  it('괄호가 붙은 어절만 nowrap 으로 묶는다', () => {
    expect(
      splitBracketTokens('2024년 2월 『어린 왕자, 영원이 된 순간』이라는 책')
    ).toEqual([
      { text: '2024년 2월 ', nowrap: false },
      { text: '『어린', nowrap: true },
      { text: ' 왕자, 영원이 된 ', nowrap: false },
      { text: '순간』이라는', nowrap: true },
      { text: ' 책', nowrap: false },
    ]);
  });

  it('한 어절 제목은 통째로 묶는다', () => {
    expect(splitBracketTokens('항상 『데미안』을')).toEqual([
      { text: '항상 ', nowrap: false },
      { text: '『데미안』을', nowrap: true },
    ]);
  });

  it('괄호가 없으면 그대로 한 조각', () => {
    expect(splitBracketTokens('괄호 없는 문장')).toEqual([
      { text: '괄호 없는 문장', nowrap: false },
    ]);
  });
});
