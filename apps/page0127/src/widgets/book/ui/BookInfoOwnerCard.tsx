'use client';

import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';

import { useQuery } from '@tanstack/react-query';

import { RECORD_SURFACE_CLASS } from '@/shared/ui/recordSurface';

import { BookDetailBackLink } from './BookDetailLayout';

import type { BookInfoOwner } from '../model/bookInfoOwner';

const Placeholder = () => (
  <div
    aria-hidden='true'
    className={`h-32 animate-pulse rounded-2xl border ${RECORD_SURFACE_CLASS}`}
  />
);
const OwnerRecord = dynamic(
  () => import('./OwnerRecord').then((m) => m.OwnerRecord),
  { loading: Placeholder }
);

/** 서재에서 책을 눌러 들어왔을 때만 ?from=아이디&rec=기록id 가 붙는다(/[username]/[bookId]/info) */
const useOwnerParams = () => {
  const searchParams = useSearchParams();
  const from = searchParams.get('from');
  const rec = searchParams.get('rec');
  return from && rec ? { from, rec } : null;
};

type OwnerProps = {
  isbn: string;
  owner: NonNullable<ReturnType<typeof useOwnerParams>>;
};
const useBookInfoOwner = ({ isbn, owner }: OwnerProps) => {
  const query = useQuery({
    queryKey: ['books', 'info-owner', isbn, owner.from, owner.rec],
    queryFn: async () => {
      const { apiClient } = await import('@/shared/api/client');
      const { data } = await apiClient.get<BookInfoOwner | null>(
        `/books/info/${encodeURIComponent(isbn)}/owner`,
        { params: owner }
      );
      return data;
    },
    staleTime: 1000 * 60,
  });
  return { owner, ...query };
};

/**
 * 맨 위 "← 전체 도서" 자리 — 서재에서 왔으면 "← OO님의 서재로".
 *
 * 페이지는 CDN 캐시(ISR)라 서버에서 ?from 을 읽지 않는다. Suspense 의 fallback 으로
 * 원래 링크(전체 도서)를 넘겨받아, 서재에서 온 게 아니면 그대로 그린다.
 */
export const BookInfoBackLink = ({ isbn }: { isbn: string }) => {
  const owner = useOwnerParams();
  return owner ? (
    <OwnerBackLink isbn={isbn} owner={owner} />
  ) : (
    <AllBooksBackLink />
  );
};
const OwnerBackLink = (props: OwnerProps) => {
  const { owner, data } = useBookInfoOwner(props);

  const name = data?.displayName ?? owner.from;
  return (
    <BookDetailBackLink href={`/${encodeURIComponent(owner.from)}`}>
      {name}님의 서재로
    </BookDetailBackLink>
  );
};

export const AllBooksBackLink = () => (
  <BookDetailBackLink href='/books/all'>전체 도서</BookDetailBackLink>
);

/**
 * 책 정보 페이지 맨 위 "OO님의 기록" 카드 (2026-12-09 HJ D안).
 *
 * 남의 서재에서 책을 누르면 얇은 기록 페이지 대신 책 정보 페이지로 오고, 여기서 그 사람의 기록을 본다.
 * - 모두: 상태·완독일·별점·한줄평
 * - 공식 서재(/page0127)만: 모은 문장까지. 메모는 본인만 읽는다.
 * 바탕은 "기록" 표시인 옅은 파랑(RECORD_SURFACE_CLASS) — 내 기록 페이지와 같은 색.
 */
export const BookInfoOwnerCard = ({ isbn }: { isbn: string }) => {
  const owner = useOwnerParams();
  return owner ? <OwnerCard isbn={isbn} owner={owner} /> : null;
};
const OwnerCard = (props: OwnerProps) => {
  const { data, isPending, isError } = useBookInfoOwner(props);
  if (isError) return null;

  // 자리를 먼저 잡아 카드가 늦게 끼어들며 아래를 밀지 않게(CLS)
  if (isPending) return <Placeholder />;
  if (!data) return null;

  return <OwnerRecord data={data} />;
};
