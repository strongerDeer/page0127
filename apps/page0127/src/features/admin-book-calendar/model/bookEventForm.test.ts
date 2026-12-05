import { describe, expect, it } from 'vitest';

import { EMPTY_BOOK_EVENT_FIELDS, toBookEventRow } from './bookEventForm';

import type { BookEventFields } from './bookEventForm';

const fields = (over: Partial<BookEventFields>): BookEventFields => ({
  ...EMPTY_BOOK_EVENT_FIELDS,
  title: '2027 서울국제도서전',
  starts_on: '2027-06-16',
  ...over,
});

describe('toBookEventRow', () => {
  it('빈 칸은 null 로, 이름은 앞뒤 공백을 지운다', () => {
    const row = toBookEventRow(fields({ title: '  도서전 ', place: ' ' }));
    expect(row.title).toBe('도서전');
    expect(row.place).toBeNull();
    expect(row.ends_on).toBeNull();
  });

  it('이름·시작 날짜는 꼭 있어야 한다', () => {
    expect(() => toBookEventRow(fields({ title: ' ' }))).toThrow('이름');
    expect(() => toBookEventRow(fields({ starts_on: '' }))).toThrow(
      '시작 날짜'
    );
  });

  it('끝이 시작보다 빠르면 막는다', () => {
    expect(() => toBookEventRow(fields({ ends_on: '2027-06-01' }))).toThrow(
      '끝 날짜'
    );
  });

  it('링크는 https 만', () => {
    expect(() =>
      toBookEventRow(fields({ link_url: 'http://sibf.kr' }))
    ).toThrow('https');
    expect(
      toBookEventRow(fields({ link_url: 'https://sibf.kr' })).link_url
    ).toBe('https://sibf.kr');
  });

  it('예매 칸은 기념일·매년 반복에 못 쓴다', () => {
    expect(() =>
      toBookEventRow(fields({ kind: 'day', ticket_starts_on: '2027-05-01' }))
    ).toThrow('예매 칸');
    expect(() =>
      toBookEventRow(
        fields({ repeats_yearly: true, early_bird_starts_on: '2027-05-01' })
      )
    ).toThrow('예매 칸');
  });

  it('매년 반복은 1년보다 짧은 기간만', () => {
    expect(() =>
      toBookEventRow(
        fields({
          kind: 'day',
          repeats_yearly: true,
          starts_on: '2026-09-01',
          ends_on: '2027-09-01',
        })
      )
    ).toThrow('1년');
  });
});
