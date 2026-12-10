import { describe, expect, it, vi } from 'vitest';

import {
  getFollowingBookReaders,
  getPublicReaderTotal,
} from './getBookReaders';

import type { SupabaseClient } from '@supabase/supabase-js';

vi.mock('server-only', () => ({}));
vi.mock('@/entities/follow/api/getConnectionIds', () => ({
  getConnectionIds: vi.fn(),
}));

describe('getPublicReaderTotal', () => {
  it('공개 리더 수에 필요한 사용자 ID만 읽고 재독은 한 명으로 센다', async () => {
    const books = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        error: null,
        data: [{ user_id: 'a' }, { user_id: 'b' }, { user_id: 'a' }],
      }),
    };
    const from = vi.fn().mockReturnValue(books);

    await expect(
      getPublicReaderTotal({ from } as unknown as SupabaseClient, 'isbn')
    ).resolves.toBe(2);
    expect(from).toHaveBeenCalledExactlyOnceWith('books');
    expect(books.select).toHaveBeenCalledExactlyOnceWith('user_id');
    expect(books.eq).toHaveBeenCalledWith('is_public', true);
    expect(books.in).toHaveBeenCalledWith('status', ['reading', 'completed']);
  });
});

describe('getFollowingBookReaders', () => {
  it('보는 사람이 팔로우한 리더의 공개 완독만 조회하고 재독은 한 명으로 센다', async () => {
    const followed = ['friend-a', 'friend-b'];
    const follows = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({
        error: null,
        data: followed.map((following_id) => ({ following_id })),
      }),
    };
    const books = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi
        .fn()
        .mockResolvedValueOnce({
          error: null,
          data: [
            {
              id: 'friend-b-new',
              user_id: 'friend-b',
              status: 'completed',
              updated_at: '2026-12-03T00:00:00Z',
              is_life_book: false,
            },
            {
              id: 'friend-a-read',
              user_id: 'friend-a',
              status: 'completed',
              updated_at: '2026-12-02T00:00:00Z',
              is_life_book: true,
            },
            {
              id: 'friend-b-old',
              user_id: 'friend-b',
              status: 'completed',
              updated_at: '2026-12-01T00:00:00Z',
              is_life_book: true,
            },
          ],
        })
        .mockResolvedValueOnce({
          error: null,
          data: [
            { id: 'friend-b-old', user_id: 'friend-b' },
            { id: 'friend-b-older', user_id: 'friend-b' },
          ],
        }),
    };
    const profiles = {
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({
        error: null,
        data: followed.map((id) => ({
          id,
          username: id,
          nickname: null,
          photo_url: null,
        })),
      }),
    };
    const tables = { follows, books, profiles };
    const supabase = {
      from: vi.fn((table: keyof typeof tables) => tables[table]),
    } as unknown as SupabaseClient;

    const readers = await getFollowingBookReaders(
      supabase,
      'isbn',
      'viewer-id'
    );

    expect(follows.eq).toHaveBeenCalledWith('follower_id', 'viewer-id');
    expect(books.eq).toHaveBeenCalledWith('isbn', 'isbn');
    expect(books.eq).toHaveBeenCalledWith('is_public', true);
    expect(books.in).toHaveBeenCalledWith('user_id', followed);
    expect(books.in).toHaveBeenCalledWith('status', ['completed']);
    expect(books.in).toHaveBeenCalledWith('user_id', ['friend-b']);
    expect(books.eq).toHaveBeenCalledWith('status', 'completed');
    expect(books.eq).toHaveBeenCalledWith('is_life_book', true);
    expect(
      books.eq.mock.calls.filter(([column]) => column === 'is_public')
    ).toEqual([
      ['is_public', true],
      ['is_public', true],
    ]);
    expect(profiles.in).toHaveBeenCalledWith('id', ['friend-b', 'friend-a']);
    expect(readers).toMatchObject([
      { profile: { id: 'friend-b' }, bookId: 'friend-b-old', isLifeBook: true },
      {
        profile: { id: 'friend-a' },
        bookId: 'friend-a-read',
        isLifeBook: true,
      },
    ]);
  });

  it('재독으로 첫 페이지가 차도 조회를 계속하고 서로 다른 리더 20명에서 멈춘다', async () => {
    const ids = Array.from({ length: 25 }, (_, index) => `reader-${index}`);
    const completed = (user_id: string, secondsAgo: number) => ({
      id: `${user_id}-${secondsAgo}`,
      user_id,
      status: 'completed',
      is_life_book: true,
      updated_at: new Date(
        Date.UTC(2026, 11, 10) - secondsAgo * 1000
      ).toISOString(),
    });
    const first = Array.from({ length: 60 }, (_, index) =>
      completed(ids[0], index)
    );
    const second = [
      ...ids.slice(1).map((id, index) => completed(id, index + 60)),
      ...Array.from({ length: 36 }, (_, index) =>
        completed(ids[0], index + 84)
      ),
    ];
    const follows = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({
        data: ids.map((following_id) => ({ following_id })),
        error: null,
      }),
    };
    const books = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi
        .fn()
        .mockResolvedValueOnce({ data: first, error: null })
        .mockResolvedValueOnce({ data: second, error: null }),
    };
    const profiles = {
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({
        data: ids.slice(0, 20).map((id) => ({ id })),
        error: null,
      }),
    };
    const tables = { follows, books, profiles };
    const supabase = {
      from: vi.fn((table: keyof typeof tables) => tables[table]),
    } as unknown as SupabaseClient;

    const readers = await getFollowingBookReaders(supabase, 'isbn', 'viewer');

    expect(readers.map(({ profile }) => profile.id)).toEqual(ids.slice(0, 20));
    expect(books.range.mock.calls).toEqual([
      [0, 59],
      [60, 119],
    ]);
  });

  it('팔로우하는 사람이 없으면 공개 도서나 프로필을 추가로 조회하지 않는다', async () => {
    const follows = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    const from = vi.fn().mockReturnValue(follows);

    await expect(
      getFollowingBookReaders(
        { from } as unknown as SupabaseClient,
        'isbn',
        'viewer-id'
      )
    ).resolves.toEqual([]);
    expect(from).toHaveBeenCalledExactlyOnceWith('follows');
  });
});
