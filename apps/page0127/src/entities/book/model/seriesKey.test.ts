import { describe, expect, it } from 'vitest';

import { groupBySeries, seriesKey } from './seriesKey';

const AUTHOR = '키시모토 마사시 글,그림';

describe('seriesKey', () => {
  it('끝의 권 번호만 다른 책은 같은 시리즈다', () => {
    const key = seriesKey('NARUTO 나루토 49', AUTHOR);
    expect(seriesKey('NARUTO 나루토 1', AUTHOR)).toBe(key);
    expect(seriesKey('NARUTO 나루토49', AUTHOR)).toBe(key);
    expect(seriesKey('NARUTO 나루토 제12권', AUTHOR)).toBe(key);
    expect(seriesKey('NARUTO 나루토 (3)', AUTHOR)).toBe(key);
    expect(seriesKey('NARUTO 나루토 Vol.7', AUTHOR)).toBe(key);
    expect(seriesKey('NARUTO 나루토 10권', AUTHOR)).toBe(key);
  });

  it('(완결)·(개정판) 같은 꼬리표가 붙어도 같은 시리즈다', () => {
    expect(seriesKey('슬램덩크 31 (완결)', '이노우에 다케히코')).toBe(
      seriesKey('슬램덩크 2', '이노우에 다케히코')
    );
  });

  it('저자가 다르면 다른 시리즈다', () => {
    expect(seriesKey('이야기 1', '가')).not.toBe(seriesKey('이야기 2', '나'));
  });

  it('제목 자체가 숫자인 책·숫자가 붙은 제목은 건드리지 않는다', () => {
    expect(seriesKey('1984', '조지 오웰')).not.toBe(
      seriesKey('1985', '조지 오웰')
    );
    expect(seriesKey('2666', '로베르토 볼라뇨')).not.toBe(
      seriesKey('2667', '로베르토 볼라뇨')
    );
    // 숫자가 단어에 붙어 있으면 권 번호가 아니다
    expect(seriesKey('1Q84', '무라카미 하루키')).not.toBe(
      seriesKey('1Q85', '무라카미 하루키')
    );
    expect(seriesKey('Catch-22', '조지프 헬러')).not.toBe(
      seriesKey('Catch-23', '조지프 헬러')
    );
  });

  it('저자 정보가 없으면 번호를 떼지 않는다 — 다른 책을 한데 묶지 않으려고', () => {
    expect(seriesKey('이야기 1', null)).not.toBe(seriesKey('이야기 2', null));
    expect(seriesKey('이야기 1', '')).not.toBe(seriesKey('이야기 2', ''));
  });
});

describe('groupBySeries', () => {
  const book = (title: string, author: string | null = AUTHOR) => ({
    title,
    author,
  });

  it('처음 나온 순서를 지키며 시리즈끼리 묶는다', () => {
    const groups = groupBySeries([
      book('나루토 3'),
      book('위대한 개츠비', '피츠제럴드'),
      book('나루토 2'),
      book('나루토 1'),
    ]);
    expect(groups.map((g) => g.books.map((b) => b.title))).toEqual([
      ['나루토 3', '나루토 2', '나루토 1'],
      ['위대한 개츠비'],
    ]);
  });

  it('한 권짜리는 그대로 한 묶음이다', () => {
    expect(groupBySeries([book('모순', '양귀자')])).toHaveLength(1);
    expect(groupBySeries([])).toEqual([]);
  });
});
