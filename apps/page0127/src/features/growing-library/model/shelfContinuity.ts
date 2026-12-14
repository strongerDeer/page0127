import {
  SHELF_CATEGORY_DIVIDER_GAP,
  SHELF_CATEGORY_DIVIDER_SIZE,
  type ShelfRow,
} from './shelfLayout';

type Section = {
  row: ShelfRow;
  offset?: number;
  reserved?: boolean;
  fixed?: boolean;
};

const BOOK_GAP = 1.2;
const FLOOR_TOLERANCE = 1;

/**
 * Close joins between shelf sections with a single continuous floor.
 * A fixed section can anchor the next group when its reserved space faces away.
 */
export const joinShelfSections = (sections: readonly Section[], anchor: 'left' | 'right') => {
  const ordered = anchor === 'left' ? sections : [...sections].reverse();
  const adjusted = new Map<ShelfRow, ShelfRow>();
  let previous: { floor: number; edge: number } | undefined;

  for (const { row, offset = 0, reserved, fixed } of ordered) {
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

    const leadingDivider = first.categoryDivider
      ? SHELF_CATEGORY_DIVIDER_SIZE + SHELF_CATEGORY_DIVIDER_GAP
      : 0;
    const left = first.x - leadingDivider + offset;
    const right = last.x + last.w + offset;
    let shift = 0;
    if (!fixed && !bookGap && previous && Math.abs(previous.floor - row.b) <= FLOOR_TOLERANCE) {
      shift = anchor === 'left'
        ? Math.min(0, previous.edge + BOOK_GAP - left)
        : Math.max(0, previous.edge - BOOK_GAP - right);
    }
    if (shift) {
      adjusted.set(row, {
        ...row,
        slots: row.slots.map((slot) => ({ ...slot, x: slot.x + shift })),
      });
    }
    previous = { floor: row.b, edge: (anchor === 'left' ? right : left) + shift };
  }
  return adjusted;
};
