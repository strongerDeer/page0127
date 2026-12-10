import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import { GlobalBookCommentSection } from './GlobalBookCommentSection';

import type { ComponentProps } from 'react';

const mocks = vi.hoisted(() => ({
  useNearViewport: vi.fn(),
  useCurrentUserContext: vi.fn(),
  commentThread: vi.fn<(props: unknown) => null>(() => null),
}));

vi.mock('@/shared/lib/hooks/useNearViewport', () => ({
  useNearViewport: mocks.useNearViewport,
}));
vi.mock('@/entities/user', () => ({
  useCurrentUserContext: mocks.useCurrentUserContext,
}));
vi.mock('@/features/comment', () => ({
  CommentThread: mocks.commentThread,
  countComments: () => 0,
  useCommentCount: () => 0,
}));

type InitialComments = ComponentProps<
  typeof GlobalBookCommentSection
>['initialComments'];

describe('책 상세 댓글 조회', () => {
  it.each<{
    name: string;
    initialComments: InitialComments;
    currentUser: { id: string } | null | undefined;
    near: boolean;
    fetchEnabled: boolean;
  }>([
    {
      name: '비회원의 빈 서버 목록',
      initialComments: [],
      currentUser: null,
      near: true,
      fetchEnabled: false,
    },
    {
      name: '로그인 확인 중',
      initialComments: [],
      currentUser: undefined,
      near: true,
      fetchEnabled: false,
    },
    {
      name: '영역에 도달한 회원',
      initialComments: [],
      currentUser: { id: 'reader' },
      near: true,
      fetchEnabled: true,
    },
    {
      name: '화면 밖의 회원',
      initialComments: [],
      currentUser: { id: 'reader' },
      near: false,
      fetchEnabled: false,
    },
    {
      name: '실패한 서버 조회 복구',
      initialComments: undefined,
      currentUser: null,
      near: true,
      fetchEnabled: true,
    },
  ])('$name', ({ initialComments, currentUser, near, fetchEnabled }) => {
    mocks.useNearViewport.mockReturnValue(near);
    mocks.useCurrentUserContext.mockReturnValue({ currentUser });

    renderToStaticMarkup(
      <GlobalBookCommentSection
        globalBookId='book'
        initialComments={initialComments}
      />
    );

    expect(mocks.commentThread.mock.lastCall?.[0]).toMatchObject({
      initialComments,
      fetchEnabled,
    });
  });
});
