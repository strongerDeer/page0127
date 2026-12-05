import { NextRequest } from 'next/server';

import { expect, it, vi } from 'vitest';

import { parseImportText } from '@/features/book-import/model/parseImportText';
import {
  toImportPayload,
  toReviewItems,
} from '@/features/book-import/model/review';

import { POST } from './route';

import type { ProviderBook } from '@/entities/book';

const { insert } = vi.hoisted(() => ({ insert: vi.fn() }));

vi.mock('@/shared/api/book-provider', () => ({
  getBookProvider: () => ({
    getByIsbn: async (isbn: string) => ({ isbn, source: 'aladin' }),
  }),
}));

vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({ upsert: async () => ({ error: null }) }),
  }),
}));

vi.mock('@/shared/lib/cache/revalidateBookInfoPages', () => ({
  revalidateBookInfoPages: vi.fn(),
}));

vi.mock('../../_helpers/auth', () => ({
  getCurrentUser: async () => ({ user: { id: 'reader' }, error: null }),
  getSupabaseClient: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ or: async () => ({ data: [], error: null }) }),
      }),
      insert,
    }),
  }),
}));

// 빈 값은 화면(parseImportText)에서 공개로 읽는다(HJ 2026-12-05 A안). is_public 없는 옛 요청은 서버가 비공개로 담는다
it('CSV에 적힌 공개 범위를 DB 등록에 전달하고, 빈 값은 공개·is_public 없는 이전 요청은 비공개로 담는다', async () => {
  insert.mockImplementation((rows: { isbn: string }[]) => ({
    select: async () => ({
      data: rows.map(({ isbn }) => ({ id: isbn, source: 'aladin' })),
      error: null,
    }),
  }));

  const { rows } = parseImportText(
    [
      '제목,ISBN,공개',
      '공개 책,9788937460449,공개',
      '비공개 책,9791190090018,비공개',
      '공개 범위가 비어 있는 책,9788934972464,',
    ].join('\n')
  );
  const items = toReviewItems(
    rows,
    rows.map(({ isbn }) => ({
      candidates: [{ isbn } as ProviderBook],
      picked: 0,
    }))
  );
  const books = toImportPayload(items, 'completed', () => false);
  const { is_public: _visibility, ...legacyBook } = books[0];
  const request = new NextRequest('http://localhost/api/books/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      books: [...books, { ...legacyBook, isbn: '9788936434120' }],
    }),
  });

  expect((await POST(request)).status).toBe(201);
  expect(insert).toHaveBeenCalledExactlyOnceWith([
    expect.objectContaining({ isbn: '9788937460449', is_public: true }),
    expect.objectContaining({ isbn: '9791190090018', is_public: false }),
    expect.objectContaining({ isbn: '9788934972464', is_public: true }),
    expect.objectContaining({ isbn: '9788936434120', is_public: false }),
  ]);
});
