import type { ShelfRow } from './shelfLayout';

// 가장 짧은 월 장면(950ms)에서도 다음 컷 전에 모든 책이 제자리에 멈춘다.
export const ARRIVAL_MS = 290;
// 월 전환 첫 렌더링 중 앞선 두 권의 등장 시각이 겹치지 않도록 여유를 둔다.
const START_MS = 180;
const SPAN_MS = 370;
const INDIVIDUAL_LIMIT = 12;

type Position = { id: string; x: number; bottom: number };

export const arrivalDelays = (positions: Position[]) => {
  const rows: Position[][] = [];
  for (const book of [...positions].sort((a, b) => b.bottom - a.bottom)) {
    const row = rows.at(-1);
    // 연결된 선반 원화의 미세한 단차는 같은 줄로 본다.
    if (row && row[0].bottom - book.bottom <= 2) row.push(book);
    else rows.push([book]);
  }
  const groups: Position[][] = [];
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x);
    // 많은 달은 선반 단위로 묶고, 한 줄에만 몰려도 좌우 순서가 보이게 한다.
    const parts = positions.length <= INDIVIDUAL_LIMIT ? row.length :
      Math.min(row.length, Math.max(1, Math.floor(7 / rows.length)));
    for (let i = 0; i < parts; i++) {
      groups.push(row.slice(Math.floor(i * row.length / parts), Math.floor((i + 1) * row.length / parts)));
    }
  }
  const delays = new Map<string, number>();
  const stride = Math.min(100, SPAN_MS / Math.max(1, groups.length - 1));
  groups.forEach((group, index) => {
    for (const { id } of group) delays.set(id, START_MS + Math.round(index * stride));
  });
  return delays;
};

export const shelfArrivalDelays = (
  fresh: ReadonlySet<string>,
  sections: { rows: ShelfRow[]; offset: number }[]
) => {
  const positions: Position[] = [];
  for (const { rows, offset } of sections) {
    for (const row of rows) {
      for (const { book, x, y, h } of row.slots) {
        if (fresh.has(book.id)) positions.push({ id: book.id, x: x + offset, bottom: y + h });
      }
    }
  }
  return arrivalDelays(positions);
};
