import { expect, it, vi } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { getShelfBookDimensions } from './getShelfBookDimensions';

import type { SupabaseClient } from '@supabase/supabase-js';

vi.mock('server-only', () => ({}));
vi.mock('@/entities/book/api/prepareShelfSpines', () => ({
  prepareShelfSpines: vi.fn(),
}));

it('공개 판형만 재사용하고 추가·삭제한 책과 미승인 판형은 매번 새로 반영한다', async () => {
  const read = vi.fn((_: string, batch: string[]) => ({
    data: batch.map((isbn) => ({
      isbn,
      review_status: isbn === 'pending' ? 'pending' : 'approved',
      width_mm: 128,
      height_mm: 190,
      thickness_mm: 12,
    })),
    error: null,
  }));
  const client = {
    from: () => ({ select: () => ({ in: read }) }),
  } as unknown as SupabaseClient;
  const load = (ids: string[]) =>
    getShelfBookDimensions(
      client,
      ids.map((isbn) => createTestBook({ isbn }))
    );
  const ids = Array.from({ length: 291 }, (_, i) => String(i));
  vi.useFakeTimers();
  try {
    await load(ids);
    expect(read).toHaveBeenCalledTimes(3);
    read.mockClear();
    expect((await load(ids)).size).toBe(291);
    expect(read).not.toHaveBeenCalled();
    const updated = await load([...ids.slice(1), 'new']);
    expect(read).toHaveBeenCalledWith('isbn', ['new']);
    expect(updated.has('0')).toBe(false);
    expect(updated.has('new')).toBe(true);
    await load(['pending']);
    await load(['pending']);
    expect(read).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(61_000);
    await load(ids);
    expect(read).toHaveBeenCalledTimes(6);
  } finally {
    vi.useRealTimers();
  }
});
