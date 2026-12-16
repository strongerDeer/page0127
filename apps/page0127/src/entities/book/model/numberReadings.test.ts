import { describe, expect, it } from 'vitest';

import { numberReadings } from './numberReadings';

type Row = {
  id: string;
  read_count: number;
  completed_date: string | null;
  completed_year: number | null;
  created_at: string;
};

const createRow = (overrides: Partial<Row> = {}): Row => ({
  id: crypto.randomUUID(),
  read_count: 1,
  completed_date: '2026-01-01',
  completed_year: null,
  created_at: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

describe('numberReadings', () => {
  it('저장된 회독 수가 모두 1이어도 읽은 순서대로 번호를 매긴다', () => {
    // 중복 감지가 ISBN 표기 차이로 빗나가면 재독인데도 둘 다 1 로 저장된다.
    // 목록이 "1회독 / 1회독" 이 되면 어느 쪽이 나중인지 알 수 없다.
    const rows = [
      createRow({ id: 'first', completed_date: '2025-09-12' }),
      createRow({ id: 'second', completed_date: '2026-05-08' }),
    ];

    expect(
      numberReadings(rows).map((row) => [row.id, row.reading_number])
    ).toEqual([
      ['second', 2],
      ['first', 1],
    ]);
  });

  it('최신 회독을 맨 위에 둔다', () => {
    const rows = [
      createRow({ id: 'old', completed_date: '2024-01-01' }),
      createRow({ id: 'new', completed_date: '2026-01-01' }),
      createRow({ id: 'mid', completed_date: '2025-01-01' }),
    ];

    expect(numberReadings(rows).map((row) => row.id)).toEqual([
      'new',
      'mid',
      'old',
    ]);
  });

  it('첫 회독이 이미 삭제된 경우 남은 한 건을 1회독으로 센다', () => {
    const rows = [createRow({ id: 'only', read_count: 3 })];

    expect(numberReadings(rows)[0].reading_number).toBe(1);
  });

  it('중간 회독이 삭제돼도 남은 기록의 순번은 연속이다', () => {
    const rows = [
      createRow({ id: 'first', read_count: 1, completed_date: '2024-01-01' }),
      createRow({ id: 'third', read_count: 3, completed_date: '2026-01-01' }),
    ];

    expect(
      numberReadings(rows).map((row) => [row.id, row.reading_number])
    ).toEqual([
      ['third', 2],
      ['first', 1],
    ]);
  });

  it('연도만 아는 완독은 등록일이 늦어도 해당 연도에 센다', () => {
    const rows = [
      createRow({ id: 'later', completed_date: '2023-02-12' }),
      createRow({
        id: 'earlier',
        completed_date: null,
        completed_year: 2020,
        created_at: '2026-12-16T12:00:00.000Z',
      }),
    ];

    expect(numberReadings(rows).map((row) => row.id)).toEqual([
      'later',
      'earlier',
    ]);
  });

  it('완독일이 같으면 등록 시각과 기록 ID로 순서를 정한다', () => {
    const rows = [
      createRow({ id: 'b' }),
      createRow({ id: 'c', created_at: '2025-12-31T00:00:00.000Z' }),
      createRow({ id: 'a' }),
    ];

    expect(numberReadings(rows).map((row) => row.id)).toEqual(['b', 'a', 'c']);
    expect(numberReadings([...rows].reverse())).toEqual(numberReadings(rows));
  });

  it('완독일이 없으면 등록 시각으로 순서를 정한다', () => {
    // 읽는 중인 회독은 완독일이 없다 — 등록 시각이 그 자리를 대신한다
    const rows = [
      createRow({
        id: 'reading',
        completed_date: null,
        created_at: '2026-06-01T00:00:00.000Z',
      }),
      createRow({
        id: 'done',
        completed_date: '2026-01-01',
        created_at: '2026-01-01T00:00:00.000Z',
      }),
    ];

    expect(
      numberReadings(rows).map((row) => [row.id, row.reading_number])
    ).toEqual([
      ['reading', 2],
      ['done', 1],
    ]);
  });

  it('원본 배열을 바꾸지 않는다', () => {
    const rows = [
      createRow({ id: 'old', completed_date: '2024-01-01' }),
      createRow({ id: 'new', completed_date: '2026-01-01' }),
    ];

    numberReadings(rows);

    expect(rows.map((row) => row.id)).toEqual(['old', 'new']);
  });

  it('빈 목록은 빈 목록으로 돌려준다', () => {
    expect(numberReadings([])).toEqual([]);
  });
});
