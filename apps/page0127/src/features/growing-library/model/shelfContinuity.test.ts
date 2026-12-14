import { describe, expect, it } from 'vitest';

import { joinShelfSections } from './shelfContinuity';
import { allocate, type ShelfBook } from './shelfLayout';

const books = [{ id: 'first', w: 30 }, { id: 'second', w: 38 }].map(
  (book): ShelfBook => ({
    ...book, title: book.id, h: 210, kind: 'spine', color: '#ccc', art: null,
  })
);
const makeSections = () => [0, 130, 260].map((l) => (
  allocate([{ l, r: l + 117, b: 300, t: 234, label: String(l) }], books, 'pack').rows[0]
));

describe('연속된 확장 선반', () => {
  it('창 쪽을 기준으로 양옆 책을 당겨도 책의 순서·판형·바닥선은 유지된다', () => {
    const [left, center, right] = makeSections();
    const leftShifted = joinShelfSections([{ row: left }, { row: center }], 'right').get(left)!;
    const rightShifted = joinShelfSections([{ row: center }, { row: right }], 'left').get(right)!;
    expect(leftShifted.slots[0].x).toBeGreaterThan(left.slots[0].x);
    expect(rightShifted.slots[0].x).toBeLessThan(right.slots[0].x);
    expect(center.slots[0].x - leftShifted.slots[1].x - leftShifted.slots[1].w).toBeCloseTo(1.2);
    expect(rightShifted.slots[0].x - center.slots[1].x - center.slots[1].w).toBeCloseTo(1.2);
    for (const [before, after] of [[left, leftShifted], [right, rightShifted]]) {
      const dimensions = (row: typeof left) => row.slots.map(({ book, y, w, h }) => [book.id, y, w, h]);
      expect(dimensions(after)).toEqual(dimensions(before));
    }
  });

  it('예약된 자리·빈 칸·다른 바닥 높이를 넘어 책을 옮기지 않는다', () => {
    const [left, center, right] = makeSections();
    for (const middle of [
      { row: center, reserved: true },
      { row: { ...center, slots: [] } },
      { row: { ...center, b: 302 } },
      { row: { ...center, bookRight: center.r - 20 } },
    ]) {
      expect(joinShelfSections([{ row: left }, middle, { row: right }], 'left').size).toBe(0);
    }
  });

  it('달력이 접합부 반대쪽에 있으면 달력과 책을 고정한 채 확장 쪽만 붙인다', () => {
    const [left, inside] = makeSections();
    const center = { ...inside, bookRight: inside.r - 20 };
    const updated = joinShelfSections([{ row: left }, { row: center, fixed: true }], 'right');
    const last = updated.get(left)!.slots.at(-1)!;
    expect(updated.has(center)).toBe(false);
    expect(center.slots[0].x - last.x - last.w).toBeCloseTo(1.2);
  });

  it('프로필 CD 좌우의 책은 고정하고 CD를 지난 다음 접합부만 닫는다', () => {
    const [left, center] = makeSections();
    const withCd = {
      ...left,
      bookGap: { l: 14, r: 58 },
      slots: [left.slots[0], { ...left.slots[1], x: 59 }],
    };
    const updated = joinShelfSections([{ row: withCd }, { row: center }], 'left');
    expect(updated.has(withCd)).toBe(false);
    const last = withCd.slots[1];
    expect(updated.get(center)!.slots[0].x - (last.x + last.w)).toBeCloseTo(1.2);

    const beforeCd = { ...withCd, slots: [withCd.slots[0]] };
    expect(joinShelfSections([{ row: beforeCd }, { row: center }], 'left').size).toBe(0);
  });

  it('책장 이동 좌표와 첫 책 앞의 분야 구분판까지 감안한다', () => {
    const [left, middle] = makeSections();
    const center = {
      ...middle,
      slots: middle.slots.map((slot, index) => index === 0
        ? { ...slot, categoryDivider: { label: '소설/시/희곡', count: 2 } }
        : slot),
    };
    const right = joinShelfSections([{ row: left, offset: -24 }, { row: center }], 'left').get(center)!;
    const lastBook = left.slots[1];
    const dividerStart = right.slots[0].x - 22 - 1.8;
    expect(dividerStart - (lastBook.x - 24 + lastBook.w)).toBeCloseTo(1.2);
  });
});
