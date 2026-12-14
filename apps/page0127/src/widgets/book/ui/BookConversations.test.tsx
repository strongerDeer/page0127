import { renderToReadableStream, renderToStaticMarkup } from 'react-dom/server';

import { expect, it, vi } from 'vitest';

import { BookConversation, BookInfoComments } from './BookConversations';

import type { Comment } from '@/entities/comment';

const viewport = vi.hoisted(() => ({ near: false }));
vi.mock('@/shared/lib/hooks/useNearViewport', () => ({
  useNearViewport: () => viewport.near,
}));
vi.mock('./GlobalBookCommentSection', () => ({
  GlobalBookCommentSection: ({
    initialComments,
  }: {
    initialComments?: Comment[];
  }) => <div>{initialComments?.[0]?.content ?? '댓글 입력'}</div>,
}));
vi.mock('./BookStreamSection', () => ({
  BookStreamSection: () => <div>활동 목록</div>,
}));

it('화면 밖의 빈 댓글과 활동은 제목과 앵커만 먼저 그린다', () => {
  viewport.near = false;
  const html = renderToStaticMarkup(
    <>
      <BookInfoComments globalBookId='book' initialComments={[]} />
      <BookConversation bookId='book' />
    </>
  );
  expect(html).toContain('이 책에 남긴 말');
  expect(html).toContain('id="book-conversation"');
  expect(html).toContain('댓글과 활동');
  expect(html).not.toContain('댓글 입력');
  expect(html).not.toContain('활동 목록');
});

it('이미 있는 댓글은 화면 밖이어도 서버에서 렌더링한다', async () => {
  viewport.near = false;
  const comment = {
    id: 'c',
    userId: null,
    parentCommentId: null,
    user: null,
    createdAt: '2026-12-14',
    updatedAt: '2026-12-14',
    content: '기존 댓글',
  };
  const stream = await renderToReadableStream(
    <BookInfoComments globalBookId='book' initialComments={[comment]} />
  );
  await stream.allReady;
  expect(await new Response(stream).text()).toContain('기존 댓글');
});

it('가까워지면 조회 실패 복구와 활동 목록을 그린다', async () => {
  viewport.near = true;
  const stream = await renderToReadableStream(
    <>
      <BookInfoComments globalBookId='book' />
      <BookConversation bookId='book' />
    </>
  );
  await stream.allReady;
  const html = await new Response(stream).text();
  expect(html).toContain('댓글 입력');
  expect(html).toContain('활동 목록');
});
