import { describe, expect, it, vi } from 'vitest';

import { resolveTransfer } from './resolveTransfer';

import type { ShelfTransfer } from './loginTransfer';
import type { PendingBook } from './types';

/** 테스트용 책 — 필요한 필드만 채운 가짜 조회 결과 */
const book = (isbn: string): PendingBook => ({
  isbn,
  provider_item_id: `item-${isbn}`,
  title: `책 ${isbn}`,
  author: null,
  publisher: null,
  cover_image: null,
  spine_image: null,
  pub_date: null,
  category: null,
  source: null,
});

const ref = (isbn: string, wish = false) => ({
  isbn,
  providerItemId: `item-${isbn}`,
  wish,
});

describe('resolveTransfer', () => {
  it('한 권 조회가 실패해도 나머지는 살리고 failed 로 센다', async () => {
    const transfer: ShelfTransfer = {
      savedAt: 1000,
      books: [ref('A'), ref('B', true), ref('C')],
      goal: null,
      lifeBookIsbn: 'A',
    };
    // 실제 네트워크 대신 가짜 조회: A 는 성공, B 는 던짐, C 는 못 찾음(null)
    const lookup = vi.fn(async (r: ShelfTransfer['books'][number]) => {
      if (r.isbn === 'B') throw new Error('network');
      return r.isbn === 'A' ? book('A') : null;
    });

    const result = await resolveTransfer(transfer, lookup);

    expect(lookup).toHaveBeenCalledTimes(3); // 실패해도 끝까지 시도한다
    expect(result.failed).toBe(2);
    expect(result.pending?.books.map((b) => b.isbn)).toEqual(['A']);
    expect(result.pending?.books[0].status).toBe('completed');
    expect(result.pending?.lifeBookIsbn).toBe('A');
    expect(result.selection).toBe(transfer); // 원본 선택은 그대로 돌려준다
  });

  it('wish 책은 읽고 싶은 책으로 담고, 전부 실패하고 목표도 없으면 pending 은 null', async () => {
    const wishOnly: ShelfTransfer = {
      savedAt: 1,
      books: [ref('W', true)],
      goal: null,
    };
    const ok = await resolveTransfer(wishOnly, async () => book('W'));
    expect(ok.pending?.books[0].status).toBe('want_to_read');

    const allFail = await resolveTransfer(wishOnly, async () => null);
    expect(allFail).toMatchObject({ pending: null, failed: 1 });
  });
});
