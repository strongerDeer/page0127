import { NextRequest } from 'next/server';

import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

import { GET as getStream } from '../stream/route';
import { POST } from './route';

const { from, maybeSingle, upsert } = vi.hoisted(() => ({
  from: vi.fn(),
  maybeSingle: vi.fn(),
  upsert: vi.fn(),
}));

const userId = '10000000-0000-4000-8000-000000000001';
const bookId = '20000000-0000-4000-8000-000000000001';
const params = { params: Promise.resolve({ id: bookId }) };
const threadRequest = new NextRequest(
  `http://localhost/api/books/${bookId}/thread-read`,
  { method: 'POST' }
);
const streamRequest = new NextRequest(
  `http://localhost/api/books/${bookId}/stream`
);
const db = new PGlite();

vi.mock('../../../_helpers/auth', () => ({
  getCurrentUser: async () => ({ user: { id: userId } }),
  getSupabaseClient: async () => ({ from }),
}));

beforeAll(async () => {
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE public.books (id uuid PRIMARY KEY);
  `);
  const migration = readFileSync(
    new URL(
      '../../../../../../../supabase/migrations/20260725000003_create_book_comments.sql',
      import.meta.url
    ),
    'utf8'
  );
  const createThreadReads = migration.match(
    /CREATE TABLE IF NOT EXISTS public\.book_thread_reads \([\s\S]*?\n\);/
  );
  if (!createThreadReads) throw new Error('book_thread_reads DDL not found');
  await db.exec(createThreadReads[0]);
  await db.query('INSERT INTO auth.users VALUES ($1)', [userId]);
});

afterAll(() => db.close());

beforeEach(async () => {
  vi.resetAllMocks();
  await db.exec('TRUNCATE public.books CASCADE');
  const lookup = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle,
  };
  from.mockImplementation((table: string) => {
    if (table === 'books') return lookup;
    if (table === 'book_thread_reads') return { upsert };
    throw new Error(`Unexpected table: ${table}`);
  });
  maybeSingle.mockImplementation(async () => {
    const { rows } = await db.query('SELECT id FROM books WHERE id = $1', [
      bookId,
    ]);
    return { data: rows[0] ?? null, error: null };
  });
});

it('returns 404 for a missing book without reading its stream or writing a read marker', async () => {
  expect((await getStream(streamRequest, params)).status).toBe(404);
  expect((await POST(threadRequest, params)).status).toBe(404);
  expect(from.mock.calls).toEqual([['books'], ['books']]);
  expect(upsert).not.toHaveBeenCalled();
});

it('returns 404 when a book is deleted between the lookup and marker upsert', async () => {
  await db.query('INSERT INTO books VALUES ($1)', [bookId]);
  let databaseError: unknown;
  upsert.mockImplementationOnce(async ({ user_id, book_id, last_read_at }) => {
    await db.query('DELETE FROM books WHERE id = $1', [book_id]);
    try {
      await db.query(
        `INSERT INTO book_thread_reads (user_id, book_id, last_read_at)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, book_id)
         DO UPDATE SET last_read_at = EXCLUDED.last_read_at`,
        [user_id, book_id, last_read_at]
      );
      return { error: null };
    } catch (error) {
      databaseError = error;
      return { error };
    }
  });

  expect((await POST(threadRequest, params)).status).toBe(404);
  expect(databaseError).toMatchObject({
    code: '23503',
    constraint: 'book_thread_reads_book_id_fkey',
  });
});

it('still records a read marker for an existing book', async () => {
  await db.query('INSERT INTO books VALUES ($1)', [bookId]);
  upsert.mockResolvedValueOnce({ error: null });

  expect((await POST(threadRequest, params)).status).toBe(200);
  expect(upsert).toHaveBeenCalledWith(
    { book_id: bookId, user_id: userId, last_read_at: expect.any(String) },
    { onConflict: 'user_id,book_id' }
  );
});

it('still returns 500 for an unrelated foreign-key error', async () => {
  await db.query('INSERT INTO books VALUES ($1)', [bookId]);
  upsert.mockResolvedValueOnce({
    error: {
      code: '23503',
      message:
        'violates foreign key constraint "book_thread_reads_user_id_fkey"',
    },
  });

  expect((await POST(threadRequest, params)).status).toBe(500);
});
