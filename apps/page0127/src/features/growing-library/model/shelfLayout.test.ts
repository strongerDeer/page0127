import { describe, expect, it } from 'vitest';

import {
  allocate,
  CABINET_SHELVES,
  cycleBooks,
  LAST_STAGE,
  roomPlan,
  type ShelfBook,
  stageForCount,
  UPPER_SHELVES,
  WALL_LEDGES,
  widePlan,
  WING_CAPACITY,
} from './shelfLayout';

const book = (i: number, extra: Partial<ShelfBook> = {}): ShelfBook => ({
  id: `b${i}`,
  title: `책 ${i}`,
  kind: 'spine',
  w: 20,
  h: 210,
  color: '#ccc',
  art: null,
  ...extra,
});
const many = (n: number, extra?: Partial<ShelfBook>) =>
  Array.from({ length: n }, (_, i) => book(i, extra));
const placed = (rows: { slots: unknown[] }[]) =>
  rows.reduce((n, row) => n + row.slots.length, 0);

describe('성장 단계 고르기', () => {
  it('0권·1권은 벽 선반 1단 — 첫 책이 꽂힐 자리', () => {
    expect(stageForCount(0)).toBe(1);
    expect(stageForCount(1)).toBe(1);
    expect(stageForCount(8)).toBe(1);
  });

  it('권수가 늘면 다음 단계로 자란다', () => {
    expect(stageForCount(9)).toBe(2);
    expect(stageForCount(17)).toBe(3);
    expect(stageForCount(48)).toBe(4);
    expect(stageForCount(49)).toBe(5);
    expect(stageForCount(169)).toBe(7);
  });

  it('169권을 넘으면 창 위 3칸까지 연 11칸 벽장', () => {
    expect(stageForCount(170)).toBe(LAST_STAGE);
    expect(stageForCount(5000)).toBe(LAST_STAGE);
  });
});

describe('첫 책 배치', () => {
  it('1권이면 벽 선반 1단(아래 선반) 첫자리에 선다', () => {
    const plan = roomPlan(stageForCount(1), [book(0)]);
    expect(plan.wall).toHaveLength(1);
    expect(plan.wall[0].label).toBe('벽 선반 1');
    const [slot] = plan.wall[0].slots;
    expect(slot.book.id).toBe('b0');
    expect(slot.x).toBeCloseTo(WALL_LEDGES[0].l + 1.4);
    // 책 바닥이 선반 판에 닿는다
    expect(slot.y + slot.h).toBeCloseTo(WALL_LEDGES[0].b);
  });

  it('벽 선반 2단 단계는 두 선반에 권수로 고르게 나눈다', () => {
    const plan = roomPlan(2, many(12));
    expect(plan.wall.map((row) => row.slots.length)).toEqual([6, 6]);
  });
});

describe('allocate', () => {
  it('칸보다 높은 책은 꽂지 않고 남긴다', () => {
    const { rows, remainder } = allocate(
      [WALL_LEDGES[0]],
      [book(0, { h: 400 })]
    );
    expect(rows[0].slots).toHaveLength(0);
    expect(remainder).toHaveLength(1);
  });

  it('칸 폭을 넘으면 다음 칸으로 넘긴다', () => {
    const { rows, remainder } = allocate([WALL_LEDGES[0]], many(30));
    const row = rows[0];
    const last = row.slots[row.slots.length - 1];
    expect(last.x + last.w).toBeLessThanOrEqual(row.r);
    expect(rows[0].slots.length + remainder.length).toBe(30);
  });

  it('책은 넣은 순서 그대로 왼쪽부터 꽂힌다', () => {
    const { rows } = allocate(CABINET_SHELVES.left.slice(0, 2), many(10), true);
    const ids = rows.flatMap((row) => row.slots.map((slot) => slot.book.id));
    expect(ids).toEqual(many(10).map((b) => b.id));
  });
});

describe('11칸 벽장', () => {
  it('169권까지는 창 위 3칸이 비어 있다', () => {
    const plan = roomPlan(LAST_STAGE, many(169));
    expect(placed(plan.wall)).toBe(169);
    expect(placed(plan.upper)).toBe(0);
  });

  it('170권째부터 창 위 3칸으로 올라간다', () => {
    const plan = roomPlan(LAST_STAGE, many(180));
    expect(placed(plan.wall)).toBe(169);
    expect(placed(plan.upper)).toBe(11);
    expect(plan.upper).toHaveLength(UPPER_SHELVES.length);
  });
});

describe('양옆 확장', () => {
  const samples = many(169, { demo: true }).map((b) => ({
    ...b,
    id: `demo-${b.id}`,
  }));

  it('실제 책이 적으면 추가 칸(창 위·양옆)은 예시 책으로만 채운다', () => {
    const plan = widePlan(many(5), samples, true);
    expect(placed(plan.center.wall)).toBe(5);
    const top = plan.center.upper.flatMap((row) => row.slots);
    expect(top.length).toBeGreaterThan(0);
    expect(top.every((slot) => slot.book.demo)).toBe(true);
    expect(plan.wings.left).toHaveLength(WING_CAPACITY);
    expect(plan.wings.left.every((b) => b.demo)).toBe(true);
    expect(plan.overflow).toBe(0);
  });

  it('예시 책 채우기를 끄면 추가 칸은 비어 있다', () => {
    const plan = widePlan(many(5), samples, false);
    expect(placed(plan.center.upper)).toBe(0);
    expect(plan.wings.left).toHaveLength(0);
    expect(plan.wings.right).toHaveLength(0);
  });

  it('실제 책이 넘치면 창 위 → 왼쪽 → 오른쪽 순으로 이어 꽂고 빈자리만 예시 책', () => {
    const real = many(169 + 60 + 10);
    const plan = widePlan(real, samples, true);
    const topReal = plan.center.upper
      .flatMap((row) => row.slots)
      .filter((slot) => !slot.book.demo);
    expect(topReal.length).toBeGreaterThan(0);
    const leftReal = plan.wings.left.filter((b) => !b.demo);
    expect(topReal.length + leftReal.length).toBe(70);
    expect(plan.wings.left).toHaveLength(WING_CAPACITY);
  });

  it('자리를 넘는 실제 책은 권수만 알린다(1,000권 배치는 후속)', () => {
    const plan = widePlan(many(1000), samples, true);
    expect(plan.overflow).toBeGreaterThan(0);
    expect(plan.wings.left.every((b) => !b.demo)).toBe(true);
  });
});

describe('cycleBooks', () => {
  it('끝에 닿으면 처음부터 돌려 쓴다', () => {
    expect(cycleBooks(many(3), 2, 4).map((b) => b.id)).toEqual([
      'b2',
      'b0',
      'b1',
      'b2',
    ]);
    expect(cycleBooks([], 0, 3)).toEqual([]);
  });
});
