import Link from 'next/link';

import { Button } from '@repo/ui';
import { PenLine } from 'lucide-react';

import { toRecordBookPath } from '../model/recordBookPath';

import type { GlobalBook } from '@/entities/book';

/**
 * "읽은 사람의 한 줄" 아래 작은 안내 — 손님·로그인 사용자 모두 같은 자리, 같은 모양.
 * 기록 폼으로 보내고, 로그인이 필요하면 미들웨어가 로그인 뒤 같은 폼으로 돌려보낸다.
 * 그래서 링크 하나로 두 상태를 다 처리한다 — 클릭 뒤 흐름만 로그인 여부로 갈린다.
 *
 * 2026-12-07 CLS: 예전엔 손님으로 확인된 뒤(하이드레이션 뒤)에만 그려서 상자가 늦게 생기며
 * 아래 "책 소개"가 73px 밀렸다(데스크탑 CLS 0.143). 손님 모양을 먼저 그리고 로그인 사용자에게만
 * 접으면 이번엔 로그인 사용자 화면이 위로 당겨진다 → 로그인 여부를 보지 않는 서버 조각으로 둔다.
 */
export const BookReviewWriteCta = ({ book }: { book: GlobalBook }) => (
  <div className='flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-4 py-3'>
    <p className='text-sm text-text-body'>이 책, 나도 한 줄 남겨 볼까요?</p>
    <Button asChild size='sm' variant='outline' className='gap-1.5'>
      <Link href={toRecordBookPath(book)}>
        <PenLine size={14} aria-hidden />
        나도 한 줄 남기기
      </Link>
    </Button>
  </div>
);
