import { describe, expect, it } from 'vitest';

import { ARRIVAL_MS, arrivalDelays, shelfArrivalDelays } from './replayArrivals';
import { TIMELAPSE_FRAMES } from './timelapse';

import type { ShelfRow } from './shelfLayout';

describe('한 달에 새로 꽂히는 책', () => {
  it('먼저 완독한 책은 위 선반에서도 먼저 보이고 연도만 있는 책은 연말에 나온다', () => {
    const delays = arrivalDelays([
      { id: 'year', x: 0, bottom: 350, completedOn: '2026' },
      { id: 'second', x: 2, bottom: 300, completedOn: '2026-12-20' },
      { id: 'first', x: 300, bottom: 200, completedOn: '2026-12-01' },
    ]);
    expect([...delays.keys()]).toEqual(['first', 'second', 'year']);
    expect(new Set(delays.values()).size).toBe(3);
  });

  it('완독일이 많은 달에도 완독순으로 묶어서 등장한다', () => {
    const delays = arrivalDelays(Array.from({ length: 25 }, (_, i) => ({
      id: String(i), x: 25 - i, bottom: 300, completedOn: '2026-12-' + String(i + 1).padStart(2, '0'),
    })));
    expect([...delays.keys()]).toEqual(Array.from({ length: 25 }, (_, i) => String(i)));
    expect(new Set(delays.values()).size).toBe(7);
  });

  it('선반 바닥이 같은 두 열은 왼쪽부터, 위에 놓인 책은 다음에 보여 준다', () => {
    const delays = arrivalDelays([
      { id: 'upper', x: 3, bottom: 290 },
      { id: 'right', x: 400, bottom: 300.5 },
      { id: 'left', x: 3, bottom: 300 },
    ]);
    expect([...delays.keys()]).toEqual(['left', 'right', 'upper']);
    expect(new Set(delays.values()).size).toBe(3);
  });

  it('확장 칸 이동을 반영하고 먼저 꽂힌 책은 지연시키지 않는다', () => {
    const row = (id: string, x: number, h: number) => ({
      slots: [{ book: { id }, x, y: 300 - h, w: 5, h }],
    } as ShelfRow);
    const sections = [
      { offset: 128, rows: [row('right', 360, 40)] },
      { offset: 0, rows: [row('old', 90, 36), row('center', 400, 30)] },
      { offset: -130, rows: [row('left', 100, 42)] },
    ];
    expect([...shelfArrivalDelays(new Set(['center', 'left', 'right']), sections).keys()])
      .toEqual(['left', 'center', 'right']);
    expect(shelfArrivalDelays(new Set(), sections).size).toBe(0);
  });

  it.each([1, 5, 12, 16, 250, 500])('%i권도 다음 달이 시작되기 전에 도착한다', (count) => {
    const delays = arrivalDelays(Array.from({ length: count }, (_, index) => ({
      id: String(index), x: index % 75, bottom: 500 - Math.floor(index / 75) * 50,
    })));
    const times = [...delays.values()];
    expect(delays.size).toBe(count);
    expect([...delays.keys()]).toEqual(Array.from({ length: count }, (_, i) => String(i)));
    expect(new Set(times).size).toBe(count > 12 ? (count === 250 ? 4 : 7) : count);
    const shortest = Math.min(...TIMELAPSE_FRAMES.map(({ duration }) => duration));
    expect(Math.max(...times) + ARRIVAL_MS).toBeLessThanOrEqual(shortest - 100);
  });
});
