import { describe, expect, it } from 'vitest';

import { centerShelfRun, joinShelfSections } from './shelfContinuity';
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

describe('선반 양끝 여백', () => {
  it('연결한 책 무리를 함께 옮겨도 폭과 책 사이의 거리를 유지한다', () => {
    const [left, right] = makeSections();
    const joined = joinShelfSections([{ row: left }, { row: right }], 'left').get(right)!;
    const limit = right.r - 20;
    const [centeredLeft, centeredRight] = centerShelfRun({ row: left }, { row: joined }, limit);
    const last = centeredRight.slots.at(-1)!;
    expect(centeredLeft.slots[0].x - left.l).toBeCloseTo(limit - last.x - last.w);
    const previous = centeredLeft.slots.at(-1)!;
    expect(centeredRight.slots[0].x - previous.x - previous.w).toBeCloseTo(1.2);
    expect(centeredRight.slots.map(({ book, w }) => [book.id, w]))
      .toEqual(joined.slots.map(({ book, w }) => [book.id, w]));
  });

  it('고정 진열과 소품 예약이 있으면 선반 배치를 움직이지 않는다', () => {
    const [left, right] = makeSections();
    const bookGap = { l: left.l + 10, r: left.l + 40 };
    expect(centerShelfRun({ row: left, fixed: true }, { row: right })).toEqual([left, right]);
    expect(centerShelfRun({ row: left }, { row: right, reserved: true })).toEqual([left, right]);
    expect(centerShelfRun({ row: { ...left, bookGap } }, { row: right })).toEqual([{ ...left, bookGap }, right]);
  });

  it('인생책 진열은 고정하고 양옆에 지정한 여백을 둔다', () => {
    const [left, middle, right] = makeSections();
    const display = { row: middle, fixed: true, clearance: 8 };
    const past = joinShelfSections([{ row: left }, display], 'right');
    const next = joinShelfSections([display, { row: right }], 'left');
    const leftEnd = past.get(left)!.slots.at(-1)!;
    const middleEnd = middle.slots.at(-1)!;
    expect(middle.slots[0].x - leftEnd.x - leftEnd.w).toBeCloseTo(8);
    expect(next.get(right)!.slots[0].x - middleEnd.x - middleEnd.w).toBeCloseTo(8);
    expect(past.has(middle) || next.has(middle)).toBe(false);
  });
});
