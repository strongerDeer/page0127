import { describe, expect, it } from 'vitest';

import {
  holidayName,
  HOLIDAYS,
  isRedDay,
  parseRestDeInfo,
  yearHolidays,
} from './holidays';

describe('holidayName — 달력 칸 공휴일 이름', () => {
  it('2026 성탄절(평일 금요일)을 찾는다', () => {
    expect(holidayName('2026-12-25')).toBe('성탄절');
  });

  it('연휴·대체공휴일도 공휴일로 본다', () => {
    expect(holidayName('2027-02-07')).toBe('설날');
    expect(holidayName('2027-02-08')).toBe('설날 연휴');
    expect(holidayName('2027-02-09')).toBe('대체공휴일');
    expect(holidayName('2028-10-05')).toBe('대체공휴일');
  });

  it('임시공휴일(선거일)도 들어 있다', () => {
    expect(holidayName('2028-04-12')).toBe('국회의원 선거일');
  });

  it('평범한 평일은 null', () => {
    expect(holidayName('2026-12-24')).toBeNull();
    expect(holidayName('2027-03-02')).toBeNull();
  });

  it('표에 없는 해는 에러 없이 null', () => {
    expect(holidayName('2030-12-25')).toBeNull();
  });
});

describe('isRedDay — 숫자를 빨갛게 칠할 날', () => {
  it('일요일이면 공휴일이 아니어도 빨강', () => {
    // 2026-12-27 은 일요일
    expect(isRedDay('2026-12-27')).toBe(true);
  });

  it('평일 공휴일은 빨강', () => {
    expect(isRedDay('2026-12-25')).toBe(true);
  });

  it('토요일·평일은 빨강 아님', () => {
    expect(isRedDay('2026-12-26')).toBe(false);
    expect(isRedDay('2026-12-24')).toBe(false);
  });
});

describe('HOLIDAYS 날짜표 형식', () => {
  it('모든 키가 실제 있는 YYYY-MM-DD 날짜', () => {
    for (const key of Object.keys(HOLIDAYS)) {
      expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${key}T00:00:00Z`).toISOString().slice(0, 10)).toBe(key);
    }
  });
});

describe('parseRestDeInfo — 특일 정보 API 응답 해석', () => {
  const wrap = (items: unknown) => ({
    response: {
      header: { resultCode: '00', resultMsg: 'NORMAL SERVICE.' },
      body: { items, numOfRows: 100, pageNo: 1, totalCount: 1 },
    },
  });

  it('여러 개(item 배열)를 날짜 키로 바꾸고 이름을 화면용으로 다듬는다', () => {
    const table = parseRestDeInfo(
      wrap({
        item: [
          {
            dateKind: '01',
            dateName: '1월1일',
            isHoliday: 'Y',
            locdate: 20270101,
            seq: 1,
          },
          {
            dateKind: '01',
            dateName: '기독탄신일',
            isHoliday: 'Y',
            locdate: 20271225,
            seq: 1,
          },
          {
            dateKind: '01',
            dateName: '대체공휴일',
            isHoliday: 'Y',
            locdate: 20271227,
            seq: 1,
          },
        ],
      })
    );
    expect(table).toEqual({
      '2027-01-01': '신정',
      '2027-12-25': '성탄절',
      '2027-12-27': '대체공휴일',
    });
  });

  it('하나뿐이면 item 이 배열이 아니라 객체로 와도 읽는다', () => {
    expect(
      parseRestDeInfo(
        wrap({
          item: { dateName: '설날', isHoliday: 'Y', locdate: '20270207' },
        })
      )
    ).toEqual({ '2027-02-07': '설날' });
  });

  it('isHoliday 가 N 인 날은 뺀다', () => {
    expect(
      parseRestDeInfo(
        wrap({
          item: [{ dateName: '어떤 날', isHoliday: 'N', locdate: 20270301 }],
        })
      )
    ).toEqual({});
  });

  it('결과 없음(items 가 빈 문자열)은 빈 표', () => {
    expect(parseRestDeInfo(wrap(''))).toEqual({});
  });

  it('오류 코드(resultCode ≠ 00)나 이상한 모양이면 던진다 — 실패가 캐시되지 않게', () => {
    expect(() =>
      parseRestDeInfo({
        response: {
          header: {
            resultCode: '30',
            resultMsg: 'SERVICE KEY IS NOT REGISTERED',
          },
        },
      })
    ).toThrow();
    expect(() => parseRestDeInfo('<OpenAPI_ServiceResponse>')).toThrow();
  });
});

describe('yearHolidays — API 결과와 코드 날짜표 합치기', () => {
  it('API 결과가 있으면 그것을 쓴다(임시공휴일 포함)', () => {
    const api = { '2027-06-03': '임시공휴일', '2027-12-25': '성탄절' };
    expect(yearHolidays('2027', api)).toEqual(api);
  });

  it('API 실패(null)나 아직 그 해 자료가 없으면(빈 표) 코드 날짜표로', () => {
    expect(yearHolidays('2027', null)['2027-02-09']).toBe('대체공휴일');
    expect(yearHolidays('2028', {})['2028-04-12']).toBe('국회의원 선거일');
  });

  it('코드 날짜표는 그 해 것만 돌려준다', () => {
    expect(
      Object.keys(yearHolidays('2027', null)).every((k) =>
        k.startsWith('2027-')
      )
    ).toBe(true);
  });

  it('holidayName·isRedDay 는 넘긴 표로 판단한다', () => {
    const table = { '2027-06-03': '임시공휴일' };
    expect(holidayName('2027-06-03', table)).toBe('임시공휴일');
    expect(isRedDay('2027-06-03', table)).toBe(true);
    expect(holidayName('2027-12-25', table)).toBeNull();
  });
});
