import { describe, expect, it } from 'vitest';

import {
  mergeWithPrevious,
  splitPastedQuotes,
  splitQuoteAt,
} from './splitPastedQuotes';

/** HJ 가 노션에 적어 둔 『모순』 문장 그대로 (2026-12-04) */
const HJ_NOTION = `295-296

인간에게는 행복만큼 불행도 필수적인 것이다. 할 수 있다면 늘 같은 불량의 행복과 불행을 누려야 사는 것처럼 사는 것이라고 이모는 죽음으로 내게 가르쳐주었다. 이모의 가르침대로 하자면 나는 김장우 손을 잡아야 <u>**옳은 것이었다.**</u>

그러나 역시 이모의 죽음이 나로 하여금 김장우의 손을 놓아버리게 만들기도 했다.

…

**어떤 종류의 불행과 행복을 택할 것인지 그것을 결정하는 문제 뿐이었다.**

나는 내게 없었던 것을 선택한 것이었다.

---`;

describe('splitPastedQuotes — 쪽수 줄이 있을 때', () => {
  it('HJ 노션 예시: 쪽수 줄부터 --- 까지 한 문장, 범위는 앞 쪽, 서식 기호는 지운다', () => {
    const quotes = splitPastedQuotes(HJ_NOTION);
    expect(quotes).toHaveLength(1);
    expect(quotes[0]!.page).toBe(295);
    expect(quotes[0]!.text).not.toMatch(/\*\*|<\/?u>/);
    expect(quotes[0]!.text).toContain('옳은 것이었다.');
    // 생략 줄(…)은 글로 남기고, 문단 사이 빈 줄은 줄바꿈 하나로
    expect(quotes[0]!.text.split('\n')).toEqual([
      expect.stringMatching(/^인간에게는/),
      '그러나 역시 이모의 죽음이 나로 하여금 김장우의 손을 놓아버리게 만들기도 했다.',
      '…',
      '어떤 종류의 불행과 행복을 택할 것인지 그것을 결정하는 문제 뿐이었다.',
      '나는 내게 없었던 것을 선택한 것이었다.',
    ]);
  });

  it('쪽수 줄마다 새 문장을 연다 — 빈 줄로는 나누지 않는다', () => {
    const quotes = splitPastedQuotes(
      '12\n첫 문단\n\n둘째 문단\n45\n다음 문장\n\n이어지는 문단'
    );
    expect(quotes).toEqual([
      { text: '첫 문단\n둘째 문단', page: 12 },
      { text: '다음 문장\n이어지는 문단', page: 45 },
    ]);
  });

  it('p.42 · 42쪽 · (42) 처럼 적은 쪽수 줄도 알아본다', () => {
    expect(
      splitPastedQuotes('p.42\n가\n42쪽\n나\n(7)\n다').map((q) => q.page)
    ).toEqual([42, 42, 7]);
  });

  it('--- 뒤 글은 쪽수 없는 문장이 되고, 쪽수 줄이 연달아 와도 빈 문장은 없다', () => {
    expect(splitPastedQuotes('10\n11\n가\n---\n나')).toEqual([
      { text: '가', page: 11 },
      { text: '나', page: null },
    ]);
  });
});

describe('splitPastedQuotes — 쪽수 줄이 없을 때', () => {
  it('한 문장만 넣어도 된다', () => {
    expect(splitPastedQuotes('  마음에 남은 한 줄  ')).toEqual([
      { text: '마음에 남은 한 줄', page: null },
    ]);
  });

  it('빈 줄마다 나눈다', () => {
    expect(splitPastedQuotes('가\n가 둘째 줄\n\n나\n\n\n다')).toEqual([
      { text: '가\n가 둘째 줄', page: null },
      { text: '나', page: null },
      { text: '다', page: null },
    ]);
  });

  it('빈 줄이 없으면 줄마다 나눈다', () => {
    expect(splitPastedQuotes('가\n나\n다').map((q) => q.text)).toEqual([
      '가',
      '나',
      '다',
    ]);
  });

  it('줄머리 기호(- • · 1.)와 감싼 따옴표를 지운다', () => {
    expect(
      splitPastedQuotes('- “가”\n• 나\n· 다\n1. 라\n2) 마').map((q) => q.text)
    ).toEqual(['가', '나', '다', '라', '마']);
  });

  it('대사처럼 안에 따옴표가 또 있으면 그대로 둔다', () => {
    expect(splitPastedQuotes('"A" 하고 말했다. "B"')[0]!.text).toBe(
      '"A" 하고 말했다. "B"'
    );
  });
});

describe('splitPastedQuotes — 문장 안 쪽수 표기', () => {
  it.each([
    ['문장이다. p.42', 42],
    ['문장이다. p 42', 42],
    ['문장이다 42p', 42],
    ['문장이다 42쪽', 42],
    ['문장이다. (63)', 63],
    ['문장이다. [63]', 63],
    ['문장이다. (p.63)', 63],
    ['문장이다 - p.120-121', 120],
    ['p.42 문장이다.', 42],
    ['42쪽: 문장이다.', 42],
  ])('%s → %i쪽', (input, page) => {
    expect(splitPastedQuotes(input)).toEqual([
      { text: expect.any(String), page },
    ]);
    expect(splitPastedQuotes(input)[0]!.text).toMatch(/^문장이다\.?$/);
  });

  it('그 밖의 숫자(1984년, 3명)는 쪽수가 아니다', () => {
    expect(splitPastedQuotes('1984년에 3명이 왔다')).toEqual([
      { text: '1984년에 3명이 왔다', page: null },
    ]);
  });

  it('영문 단어 끝 p 뒤 숫자는 쪽수가 아니다', () => {
    expect(splitPastedQuotes('step 3')[0]).toEqual({
      text: 'step 3',
      page: null,
    });
  });
});

describe('미리보기 손보기', () => {
  const list = [
    { text: '가', page: 1 },
    { text: '나', page: 2 },
    { text: '다', page: null },
  ];

  it('mergeWithPrevious — 위 문장 끝에 붙이고 위 쪽수를 쓴다', () => {
    expect(mergeWithPrevious(list, 1)).toEqual([
      { text: '가\n나', page: 1 },
      { text: '다', page: null },
    ]);
    expect(mergeWithPrevious(list, 0)).toBe(list);
  });

  it('splitQuoteAt — 글자 위치에서 둘로, 뒤 조각은 쪽수 없음', () => {
    expect(splitQuoteAt([{ text: '앞 문장\n뒤 문장', page: 5 }], 0, 4)).toEqual(
      [
        { text: '앞 문장', page: 5 },
        { text: '뒤 문장', page: null },
      ]
    );
    // 한쪽이 비면 그대로
    const one = [{ text: '가나', page: null }];
    expect(splitQuoteAt(one, 0, 0)).toBe(one);
  });
});
