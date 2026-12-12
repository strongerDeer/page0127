import { describe, expect, it } from 'vitest';

import { parseDateRange } from '@/shared/lib/admin/dateRange';

import {
  formatMetric,
  parseReport,
  REPORTS,
  toRunReportRequest,
  translateDimension,
} from './ga4Reports';

const def = (key: string) => {
  const d = REPORTS.find((r) => r.key === key);
  if (!d) throw new Error(key);
  return d;
};

const range = parseDateRange(
  { range: 'custom', from: '2026-10-01', to: '2026-10-15' },
  new Date('2026-10-22T03:00:00Z')
);

describe('toRunReportRequest', () => {
  it('고른 기간을 KST 날짜 그대로 넘긴다', () => {
    expect(toRunReportRequest(def('summary'), range).dateRanges).toEqual([
      { startDate: '2026-10-01', endDate: '2026-10-15' },
    ]);
  });
  it('정렬 지정이 없으면 첫 측정항목 내림차순', () => {
    const req = toRunReportRequest(def('country'), range);
    expect(req.orderBys).toEqual([
      { metric: { metricName: 'activeUsers' }, desc: true },
    ]);
    expect(req.dimensions).toEqual([{ name: 'countryId' }]);
  });
  it('정렬 지정이 있으면 그 차원 순으로 정렬한다', () => {
    expect(toRunReportRequest(def('daily'), range).orderBys).toEqual([
      { dimension: { dimensionName: 'date' } },
    ]);
  });
});

describe('parseReport', () => {
  it('GA 문자열 숫자를 number 로, 차원 값을 한국어로 바꾼다', () => {
    const table = parseReport(def('device'), [
      {
        dimensionValues: [{ value: 'mobile' }],
        metricValues: [{ value: '12' }, { value: '30' }],
      },
    ]);
    expect(table.rows).toEqual([
      { labels: ['모바일'], raw: ['mobile'], values: [12, 30] },
    ]);
  });
  it('도시는 도시 이름 + 한국어 국가명, 원본 코드는 raw 에 남긴다', () => {
    const table = parseReport(def('city'), [
      {
        dimensionValues: [{ value: 'Boardman' }, { value: 'US' }],
        metricValues: [{ value: '3' }],
      },
    ]);
    expect(table.rows[0].labels).toEqual(['Boardman', '미국']);
    expect(table.rows[0].raw).toEqual(['Boardman', 'US']);
  });
  it('국내 도시는 한글로 표시하고 해외 및 미등록 도시의 원본은 읽을 수 있다', () => {
    const cities = [
      ['Busan', 'KR'],
      ['Seoul', 'KR'],
      ['Gimpo-si', 'KR'],
      ['Yangpyeong-gun', 'KR'],
      ['Seoul', 'US'],
      ['Unnamed', 'KR'],
    ];
    const rows = cities.map((dimensions) => ({
      dimensionValues: dimensions.map((value) => ({ value })),
      metricValues: [{ value: '1' }],
    }));
    expect(
      parseReport(def('city'), rows).rows.map(({ labels }) => labels)
    ).toEqual([
      ['부산', '대한민국'],
      ['서울', '대한민국'],
      ['김포시', '대한민국'],
      ['양평군', '대한민국'],
      ['Seoul', '미국'],
      ['Unnamed', '대한민국'],
    ]);
  });
  it('해상도와 GA가 기록한 기기 유형을 같이 읽는다', () => {
    const definition = def('resolution');
    expect(toRunReportRequest(definition, range).dimensions).toEqual([
      { name: 'screenResolution' },
      { name: 'deviceCategory' },
    ]);
    expect(
      parseReport(definition, [
        {
          dimensionValues: [{ value: '412x915' }, { value: 'mobile' }],
          metricValues: [{ value: '4' }],
        },
      ]).rows[0]?.labels
    ).toEqual(['412x915', '모바일']);
  });
  it('rows 가 없으면(데이터 0) 빈 표', () => {
    expect(parseReport(def('gender')).rows).toEqual([]);
  });
});

describe('translateDimension', () => {
  it('(not set) 은 알 수 없음으로', () => {
    expect(translateDimension('country', '(not set)')).toBe('(알 수 없음)');
  });
  it('기기·성별 번역, 모르는 값은 그대로', () => {
    expect(translateDimension('deviceCategory', 'mobile')).toBe('모바일');
    expect(translateDimension('userGender', 'female')).toBe('여성');
    expect(translateDimension('browser', 'Chrome')).toBe('Chrome');
  });
  it('국가 코드 → 한국어 국가명, 사전에 없는 코드는 그대로', () => {
    expect(translateDimension('countryId', 'KR')).toBe('대한민국');
    expect(translateDimension('countryId', 'US')).toBe('미국');
    expect(translateDimension('countryId', 'Q1')).toBe('Q1');
  });
  it('채널 그룹 → 한국어, 날짜 → MM/DD', () => {
    expect(translateDimension('sessionDefaultChannelGroup', 'Direct')).toBe(
      '직접 방문'
    );
    expect(translateDimension('date', '20261003')).toBe('10/03');
  });
});

describe('formatMetric', () => {
  it('비율은 0~1 → 퍼센트', () => {
    expect(formatMetric(0.4567, 'percent')).toBe('45.7%');
  });
  it('초는 분·초로', () => {
    expect(formatMetric(42.4, 'seconds')).toBe('42초');
    expect(formatMetric(125, 'seconds')).toBe('2분 5초');
  });
  it('정수는 천 단위 쉼표', () => {
    expect(formatMetric(12345, 'int')).toBe('12,345');
  });
});
