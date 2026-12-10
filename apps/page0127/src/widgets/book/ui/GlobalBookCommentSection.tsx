'use client';

import { useRef } from 'react';

import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';

import { useCurrentUserContext } from '@/entities/user';

import {
  CommentThread,
  countComments,
  useCommentCount,
} from '@/features/comment';

import type { Comment, CommentTarget } from '@/entities/comment';

type GlobalBookCommentSectionProps = {
  globalBookId: string;
  /**
   * 서버(ISR)가 그린 첫 목록 — 검색엔진이 "불러오는 중" 대신 실제 말을 읽게 한다.
   * 서버 조회가 실패하면 undefined로 넘어와 브라우저에서 목록을 복구한다.
   */
  initialComments?: Comment[];
};

/**
 * 전역 책 스레드 — "이 책에 남긴 말"
 *
 * 학습 포인트:
 * - 개인 책 스트림과 달리 활동 마커가 없다. 전역 책은 여러 사람이 담는 "책 그 자체"라
 *   특정 사용자의 상태 변화(담음·완독)가 존재하지 않는다.
 * - 대상만 globalBook으로 넘기면 commentApi가 알아서 전역 엔드포인트로 간다.
 * - 이름: 메뉴의 "책 이야기"(블로그)와 겹치지 않게 "이 책에 남긴 말"(HJ, 2026-11-27).
 * - 서버가 준 목록은 비회원에게 그대로 보여 준다. 로그인한 독자는 영역이 가까워지면
 *   최신 목록을 받아 댓글 작성·수정·삭제 뒤에도 같은 쿼리를 갱신한다.
 */
export const GlobalBookCommentSection = ({
  globalBookId,
  initialComments,
}: GlobalBookCommentSectionProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const near = useNearViewport(sectionRef);
  const { currentUser } = useCurrentUserContext();
  const target: CommentTarget = { type: 'globalBook', id: globalBookId };
  // 캐시가 차기 전(서버 렌더 포함)엔 서버가 준 목록으로 센다 — 제목 옆 숫자도 HTML 에 실린다
  const totalCount = useCommentCount(
    target,
    initialComments ? countComments(initialComments) : 0
  );

  return (
    <section
      ref={sectionRef}
      className='flex flex-col gap-4 border-t border-line pt-6'
    >
      <h2 className='heading-2'>
        이 책에 남긴 말
        {totalCount > 0 && (
          <span className='ml-2 text-text-subtle tabular-nums'>
            {totalCount}
          </span>
        )}
      </h2>
      <CommentThread
        target={target}
        initialComments={initialComments}
        fetchEnabled={near && (initialComments === undefined || !!currentUser)}
        refetchInitialOnMount
        placeholder='이 책에 대해 남기기…'
        emptyText='아직 이 책에 남긴 말이 없어요.'
        guestPrompt='이 책, 같이 이야기해 볼까요?'
      />
    </section>
  );
};
