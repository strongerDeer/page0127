import { beforeEach, expect, it, vi } from 'vitest';

import { getGuestbookEntry, getGuestbookPage } from './getGuestbookPage';

const mock = vi.hoisted(() => ({ fetch: vi.fn<typeof fetch>() }));
vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/admin', async () => {
  const { createClient } = await vi.importActual<typeof import('@supabase/supabase-js')>(
    '@supabase/supabase-js'
  );
  return {
    createAdminClient: () =>
      createClient('http://guestbook.test', 'test-key', {
        global: { fetch: mock.fetch },
        auth: { persistSession: false, autoRefreshToken: false },
      }),
  };
});

const viewer = '00000000-0000-0000-0000-000000000001';
const room = '00000000-0000-0000-0000-000000000002';
const note = '00000000-0000-0000-0000-000000000003';
const urls = () => mock.fetch.mock.calls.map(([input]) => new URL(String(input)).searchParams);

beforeEach(() => {
  mock.fetch.mockReset();
  mock.fetch.mockImplementation(async () =>
    new Response('[]', { headers: { 'Content-Type': 'application/json' } })
  );
});

it('관리자 클라이언트로 읽어도 보이는 쪽지만 조회하고 페이지 커서는 권한 조건과 함께 적용한다', async () => {
  const timestamp = '2026-12-14T10:00:00Z';
  await getGuestbookPage(room, viewer, { id: note, createdAt: timestamp });
  const [page, board] = urls();
  expect(page.get('is_hidden')).toBe('eq.false');
  expect(page.get('room_owner_id')).toBe(`eq.${room}`);
  expect(page.get('or')).toBe(
    `(and(or(is_public.eq.true,author_id.eq."${viewer}",room_owner_id.eq."${viewer}"),or(created_at.lt."${timestamp}",and(created_at.eq."${timestamp}",id.lt.${note}))))`
  );
  expect(board.get('is_hidden')).toBe('eq.false');
  expect(board.get('room_owner_id')).toBe(`eq.${room}`);
  expect(board.get('is_public')).toBe('eq.true');
});

it('쪽지 한 건을 새로 읽을 때도 공개 범위와 숨김 처리를 적용한다', async () => {
  await getGuestbookEntry(note, viewer);
  const [single] = urls();
  expect(single.get('id')).toBe(`eq.${note}`);
  expect(single.get('is_hidden')).toBe('eq.false');
  expect(single.get('or')).toBe(`(is_public.eq.true,author_id.eq."${viewer}",room_owner_id.eq."${viewer}")`);
});

it('작성자 여부만 UI에 넘기고 계정 ID는 직렬화하지 않는다', async () => {
  mock.fetch.mockImplementation(async (input) => {
    const url = new URL(String(input));
    return new Response(JSON.stringify(url.searchParams.has('window_slot') ? [] : [{
      id: note,
      body: '내 쪽지',
      author_id: viewer,
      created_at: '2026-12-14T10:00:00Z',
      is_public: true,
      window_slot: null,
      author: null,
    }]), { headers: { 'Content-Type': 'application/json' } });
  });
  const page = await getGuestbookPage(room, viewer);
  expect(page?.entries[0]?.ownedByViewer).toBe(true);
  expect(JSON.stringify(page)).not.toContain(viewer);
});

it('비로그인 방문자는 공개 쪽지만 받고 내 쪽지 표시는 없다', async () => {
  mock.fetch.mockImplementation(async (input) => {
    const url = new URL(String(input));
    return new Response(JSON.stringify(url.searchParams.has('window_slot') ? [] : [{
      id: note,
      body: '공개 쪽지',
      author_id: viewer,
      created_at: '2026-12-14T10:00:00Z',
      is_public: true,
      window_slot: null,
      author: null,
    }]), { headers: { 'Content-Type': 'application/json' } });
  });
  const page = await getGuestbookPage(room, null);
  const [query] = urls();
  expect(query.get('or')).toBe('(is_public.eq.true)');
  expect(page?.entries[0]?.ownedByViewer).toBe(false);
});
