import { describe, expect, it } from 'vitest';

import { parseBookCredits, toPersons } from './bookCredits';

describe('parseBookCredits', () => {
  it('역할 괄호를 뗀다', () => {
    expect(parseBookCredits('김금희 (지은이)')).toEqual({
      authors: ['김금희'],
      translators: [],
    });
  });

  it('역할은 앞에 이어진 이름들 전체에 붙는다', () => {
    expect(
      parseBookCredits(
        '로버트 루트번스타인, 미셸 루트번스타인 (지은이), 박종성 (옮긴이)'
      )
    ).toEqual({
      authors: ['로버트 루트번스타인', '미셸 루트번스타인'],
      translators: ['박종성'],
    });
  });

  it('"저/역" 꼬리 표기도 읽는다', () => {
    expect(parseBookCredits('패트릭 브링리 저/김희정,조현주 역')).toEqual({
      authors: ['패트릭 브링리'],
      translators: ['김희정', '조현주'],
    });
  });

  it('역할이 없으면 지은이로 본다', () => {
    expect(parseBookCredits('성해나')).toEqual({
      authors: ['성해나'],
      translators: [],
    });
  });

  it('그림·감수 같은 다른 역할은 뺀다', () => {
    expect(parseBookCredits('백희나 (지은이), 홍길동 (그림)')).toEqual({
      authors: ['백희나'],
      translators: [],
    });
  });

  it('비었으면 빈 목록', () => {
    expect(parseBookCredits(null)).toEqual({ authors: [], translators: [] });
    expect(parseBookCredits('  ')).toEqual({ authors: [], translators: [] });
  });
});

describe('toPersons', () => {
  it('한 명이면 객체, 여러 명이면 배열, 없으면 undefined', () => {
    expect(toPersons(['김금희'])).toEqual({
      '@type': 'Person',
      name: '김금희',
    });
    expect(toPersons(['가', '나'])).toHaveLength(2);
    expect(toPersons([])).toBeUndefined();
  });
});
