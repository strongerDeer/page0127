import { beforeEach, expect, it, vi } from 'vitest';

import {
  moments,
  momentsTitle as title,
} from '@/entities/reader-bingo/moments';

import { loadBingoAdmin } from './load';
import { createThreadPost, publishBingo } from './publish';
const mocks = vi.hoisted(() => ({
  guard: vi.fn(),
  admin: vi.fn(),
  rpc: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.refresh }));
vi.mock('@/shared/lib/admin/assertAdmin', () => ({ assertAdmin: mocks.guard }));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: mocks.admin,
}));
const labels = moments.map((m) => m.text);
const next = ['새 문항', ...labels.slice(1)];
beforeEach(() => {
  vi.clearAllMocks();
  mocks.admin.mockReturnValue({ rpc: mocks.rpc });
});
it('관리자 확인 전에 통계를 열거나 수정할 수 없다', async () => {
  mocks.guard
    .mockRejectedValueOnce(Error('blocked'))
    .mockRejectedValueOnce(Error('blocked'));
  await expect(loadBingoAdmin(1)).rejects.toThrow('blocked');
  await expect(publishBingo(1, title, title, next)).rejects.toThrow('blocked');
  expect(mocks.admin).not.toHaveBeenCalled();
});
it('빈 제목과 여러 줄, 20자가 넘는 제목과 잘못된 문항은 저장하지 않는다', async () => {
  for (const name of [' ', '가'.repeat(21), '가\n나'])
    expect((await publishBingo(1, title, name, labels)).error).toBeTruthy();
  expect((await publishBingo(1, title, title, [])).error).toBeTruthy();
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it('제목과 문항을 함께 검증하고 충돌 또는 변경 없는 경우를 안내한다', async () => {
  mocks.rpc
    .mockResolvedValueOnce({ data: 'saved' })
    .mockResolvedValueOnce({ data: 'conflict' })
    .mockResolvedValueOnce({ data: 'unchanged' });
  expect((await publishBingo(1, title, ' 새 제목 ', next)).error).toBeNull();
  expect(mocks.rpc).toHaveBeenCalledWith('publish_bingo_edition', {
    p_version: 1,
    p_title: '새 제목',
    p_previous_title: title,
    p_labels: next,
  });
  expect(mocks.refresh).toHaveBeenCalledWith('/book-bingo');
  expect((await publishBingo(1, title, title, next)).error).toContain(
    '다른 관리자'
  );
  expect((await publishBingo(1, title, title, labels)).error).toContain(
    '수정한 내용이 없어요'
  );
});

it('관리자만 게시글 링크를 생성하며 중복 이름과 잘못된 입력을 거부한다', async () => {
  mocks.guard.mockRejectedValueOnce(Error('blocked'));
  await expect(createThreadPost('월요일 글')).rejects.toThrow('blocked');
  for (const label of ['   ', 'x'.repeat(49), '두\n줄'])
    expect((await createThreadPost(label)).error).toBeTruthy();
  expect(mocks.admin).not.toHaveBeenCalled();
  mocks.rpc
    .mockResolvedValueOnce({ data: 'abcdef012345' })
    .mockResolvedValueOnce({ error: { code: '23505' } });
  expect((await createThreadPost('  월요일   글  ')).error).toBeNull();
  expect(mocks.rpc).toHaveBeenCalledWith('create_bingo_thread_post', {
    p_label: '월요일 글',
  });
  expect((await createThreadPost('월요일 글')).error).toContain('이미');
});
