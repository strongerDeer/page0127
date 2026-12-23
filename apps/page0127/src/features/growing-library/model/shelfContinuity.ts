import {
  SHELF_CATEGORY_DIVIDER_GAP,
  SHELF_CATEGORY_DIVIDER_SIZE,
  SHELF_JOIN_GAP,
  type ShelfRow,
  slotEnd,
} from './shelfLayout';

type Section = {
  row: ShelfRow;
  offset?: number;
  reserved?: boolean;
  fixed?: boolean;
  clearance?: number;
};

const FLOOR_TOLERANCE = 1;

const dividerWidth = ({ categoryDivider }: ShelfRow['slots'][number]) =>
  categoryDivider ? SHELF_CATEGORY_DIVIDER_SIZE + SHELF_CATEGORY_DIVIDER_GAP : 0;

const shiftBooks = (row: ShelfRow, shift: number): ShelfRow => ({
  ...row,
  slots: row.slots.map((slot) => ({ ...slot, x: slot.x + shift })),
});

/**
 * Close joins between shelf sections with a single continuous floor.
 * A fixed section can anchor the next group when its reserved space faces away.
 */
export const joinShelfSections = (sections: readonly Section[], anchor: 'left' | 'right') => {
  const ordered = anchor === 'left' ? sections : [...sections].reverse();
  const adjusted = new Map<ShelfRow, ShelfRow>();
  let previous: { floor: number; edge: number; clearance: number } | undefined;

  for (const { row, offset = 0, reserved, fixed, clearance = SHELF_JOIN_GAP } of ordered) {
    const first = row.slots[0];
    const last = row.slots.at(-1);
    const { bookGap } = row;
    const blocked = reserved || row.props?.length || row.bookRight !== undefined;
    // Keep both book groups around the CD fixed. The books beyond it can still
    // anchor the following section when there is nothing else in the join.
    const canAnchorAtGap = bookGap && (anchor === 'left'
      ? last && last.x >= bookGap.r
      : first && first.x <= bookGap.l);
    if (!first || !last || (!fixed && (blocked || (bookGap && !canAnchorAtGap)))) {
      previous = undefined;
      continue;
    }

    const left = first.x - dividerWidth(first) + offset;
    const right = slotEnd(last) + offset;
    let shift = 0;
    if (!fixed && !bookGap && previous && Math.abs(previous.floor - row.b) <= FLOOR_TOLERANCE) {
      shift = anchor === 'left'
        ? Math.min(0, previous.edge + previous.clearance - left)
        : Math.max(0, previous.edge - previous.clearance - right);
    }
    if (shift) adjusted.set(row, shiftBooks(row, shift));
    previous = { floor: row.b, edge: (anchor === 'left' ? right : left) + shift, clearance };
  }
  return adjusted;
};

/** Center a joined run within the usable shelf, keeping the spaces inside it intact. */
export const centerShelfRun = (
  left: Section,
  right: Section,
  bookRight?: number
): [ShelfRow, ShelfRow] => {
  const rows: [ShelfRow, ShelfRow] = [left.row, right.row];
  const first = left.row.slots[0];
  const last = right.row.slots.at(-1);
  if (!first || !last || Math.abs(left.row.b - right.row.b) > FLOOR_TOLERANCE) return rows;
  if ([left, right].some(({ row, reserved, fixed }) =>
    reserved || fixed || row.bookGap || row.props?.length || row.bookRight !== undefined
  )) return rows;

  const leftOffset = left.offset ?? 0;
  const rightOffset = right.offset ?? 0;
  const start = first.x - dividerWidth(first) + leftOffset;
  const end = last.x + last.w + rightOffset;
  const freeLeft = start - (left.row.l + leftOffset);
  const freeRight = (bookRight ?? right.row.r + rightOffset) - end;
  if (freeLeft < 0 || freeRight < 0) return rows;

  const shift = (freeRight - freeLeft) / 2;
  return shift ? [shiftBooks(left.row, shift), shiftBooks(right.row, shift)] : rows;
};
