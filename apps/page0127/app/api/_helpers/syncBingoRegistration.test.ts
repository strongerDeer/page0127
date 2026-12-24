import { NextRequest } from 'next/server';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { startMission } from '@/widgets/library/bingo/autoFill';
import {
  draw,
  type Game,
  manualTile,
  restore,
  score,
} from '@/widgets/library/bingo/board';

import { PATCH } from '../books/[id]/route';
import { syncBingoRegistration } from './syncBingoRegistration';

const getDb = vi.hoisted(() => vi.fn());
vi.mock('./auth', () => ({
  getCurrentUser: async () => ({ user: { id: 'me' } }),
  getSupabaseClient: getDb,
}));
vi.mock('./activity', () => ({ createActivity: vi.fn() }));
vi.mock('./bookDeletion', () => ({ removeDeletedBookNotifications: vi.fn() }));
vi.mock('@/entities/book/api/ensureProviderCatalog', () => ({
  ensureProviderCatalog: vi.fn(),
}));
vi.mock('@/shared/lib/cache/revalidateBookInfoPages', () => ({
  revalidateBookInfoPages: vi.fn(),
}));
const owner = 'me';
const books = Array.from({ length: 65 }, (_, i) =>
  createTestBook({
    title: '책' + i,
    id: 'b' + i,
    user_id: owner,
    isbn: 'isbn' + i,
    completed_year: 2027,
    // 연도만 아는 완독은 그 해에 등록한 날로 센다(판 시작일 2027-12-31).
    created_at: '2027-12-31T10:00:00Z',
    is_public: false,
    personal_memo: 'secret',
  })
);
const start = () => startMission(restore(null, []), [], owner);
function setup() {
  const db = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
    update: vi.fn().mockReturnThis(),
  };
  return {
    db,
    sync: (rows: typeof books) =>
      syncBingoRegistration(
        db as unknown as Parameters<typeof syncBingoRegistration>[0],
        owner,
        rows
      ),
    result: () => db.update.mock.calls.at(-1)?.[0].game as Game,
  };
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-12-31T14:59:59Z'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it('판을 열지 않고 일괄 완독을 저장하고 이후 등록도 기존 대기열에 붙인다', async () => {
  const { db, sync, result } = setup();
  db.maybeSingle
    .mockResolvedValueOnce({ data: { game: start(), revision: 2 } })
    .mockResolvedValueOnce({ data: { revision: 3 } });
  await sync(books.slice(0, 10));
  expect(db.eq).toHaveBeenCalledWith('user_id', owner);
  expect(db.eq).toHaveBeenCalledWith('edition', 2027);
  expect(db.eq).toHaveBeenCalledWith('revision', 2);
  expect(result().boards[3][4]?.id).toBe('b0');
  expect(result().auto?.queues[3]).toEqual(['b9']);
  expect(score(result().boards[3]).wins).toHaveLength(8);
  expect(JSON.stringify(result())).not.toContain('secret');
  db.maybeSingle
    .mockResolvedValueOnce({ data: { game: result(), revision: 3 } })
    .mockResolvedValueOnce({ data: { revision: 4 } });
  await sync([books[10]]);
  expect(result().auto?.queues[3]).toEqual(['b9', 'b10']);
  db.maybeSingle.mockResolvedValueOnce({
    data: { game: result(), revision: 4 },
  });
  await sync([books[10]]);
  expect(db.update).toHaveBeenCalledTimes(2);
});
// 2026-12-24 HJ: 연도 대신 판 시작일부터 센다.
it('판을 시작하기 전에 끝낸 책은 자동으로 채우지 않는다', async () => {
  const { db, sync, result } = setup();
  db.maybeSingle.mockResolvedValueOnce({
    data: { game: start(), revision: 2 },
  });
  await sync([
    { ...books[0], completed_date: '2027-12-30', completed_year: null },
  ]);
  // 본 책으로만 표시하고(나중에 다시 세지 않게) 칸에는 올리지 않는다.
  expect(result().auto?.seen).toContain('b0');
  expect(score(result().boards[3]).read).toBe(0);
});
it('날짜 없는 기록, 타인, 미완독, 설정을 끈 판을 변경하지 않는다', async () => {
  const { db, sync } = setup();
  await sync([
    { ...books[0], status: 'reading' },
    { ...books[1], user_id: 'other' },
    { ...books[2], completed_year: null },
    { ...books[3], created_at: '2024-01-01T00:00:00Z' },
  ]);
  expect(db.from).not.toHaveBeenCalled();
  db.maybeSingle.mockResolvedValueOnce({
    data: { game: restore(null, []), revision: 2 },
  });
  await sync([books[2]]);
  expect(db.update).not.toHaveBeenCalled();
});
it('동시 수정하면 최신 판의 고정 칸을 보존해 다시 저장한다', async () => {
  const { db, sync, result } = setup();
  const latest = start();
  latest.boards[3][4] = manualTile('고정');
  db.maybeSingle
    .mockResolvedValueOnce({ data: { game: start(), revision: 4 } })
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: { game: latest, revision: 5 } })
    .mockResolvedValueOnce({ data: { revision: 6 } });
  await sync([books[1]]);
  expect(result().boards[3][4]?.title).toBe('고정');
  expect(score(result().boards[3]).read).toBe(1);
  expect(db.eq).toHaveBeenCalledWith('revision', 5);
});
it('빙고 조회가 실패해도 이미 저장한 독서 기록 요청은 실패시키지 않는다', async () => {
  const { db, sync } = setup();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  db.maybeSingle.mockRejectedValueOnce(Error());
  await expect(sync(books)).resolves.toBeUndefined();
  expect(db.update).not.toHaveBeenCalled();
});
it('도전 모드에서 마지막 한 권을 등록하면 64권과 18줄이 완성된다', async () => {
  const { db, sync, result } = setup();
  const challenge = draw(8, []).map((_, i) =>
    i === 63 ? null : { ...manualTile('책' + i), read: true }
  );
  const active = startMission(
    { ...restore(null, []), mode: 'challenge', challenge },
    [],
    owner
  );
  expect(score(challenge).read).toBe(63);
  db.maybeSingle
    .mockResolvedValueOnce({ data: { game: active, revision: 8 } })
    .mockResolvedValueOnce({ data: { revision: 9 } });
  await sync([books[63]]);
  const saved = result();
  expect(score(saved.challenge!).read).toBe(64);
  expect(score(saved.challenge!).wins).toHaveLength(18);
});
it('오늘 완독 PATCH 응답 전에 같은 회원의 자동 판을 갱신한다', async () => {
  const { db, result } = setup();
  const shelf = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { status: 'reading' } }),
    update: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: {
        ...books[0],
        completed_date: '2027-12-31',
        completed_year: null,
      },
    }),
  };
  getDb.mockResolvedValue({
    from: (table: string) => (table === 'books' ? shelf : db),
  });
  db.maybeSingle
    .mockResolvedValueOnce({ data: { game: start(), revision: 3 } })
    .mockResolvedValueOnce({ data: { revision: 4 } });
  const response = await PATCH(
    new NextRequest('http://localhost/api/books/b0?complete=today', {
      method: 'PATCH',
      body: JSON.stringify({ status: 'completed' }),
    }),
    { params: Promise.resolve({ id: 'b0' }) }
  );
  expect(response.status).toBe(200);
  expect(result().boards[3][4]).toMatchObject({ id: 'b0', read: true });
  expect(db.eq).toHaveBeenCalledWith('user_id', owner);
  expect(db.eq).toHaveBeenCalledWith('edition', 2027);
  expect(shelf.update).toHaveBeenCalledTimes(1);
});
