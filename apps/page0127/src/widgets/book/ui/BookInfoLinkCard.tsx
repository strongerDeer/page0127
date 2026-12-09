import Link from 'next/link';

import { ArrowRight, Star } from 'lucide-react';

type BookInfoLinkCardProps = {
  href: string;
  /** 공개 기록 기준 완독한 사람 수(사람 단위) */
  completedCount: number;
  /** 평균 별점 — 별점이 하나도 없으면 null */
  avgRating: number | null;
};

/**
 * 기록 페이지 → 책 정보 페이지로 가는 카드 (2026-12-09 HJ D안).
 *
 * 기록 페이지는 "한 사람의 기록", 책 정보는 "책 한 권"(평균 별점·읽은 사람의 한 줄·예스24).
 * 예전엔 두 페이지가 서로 이어지지 않아 같은 책 페이지가 둘인 것처럼 헷갈렸다.
 */
export const BookInfoLinkCard = ({
  href,
  completedCount,
  avgRating,
}: BookInfoLinkCardProps) => (
  <Link
    href={href}
    prefetch={false}
    className='group flex items-center gap-3 rounded-2xl border border-line bg-card p-4 transition-colors hover:border-primary/40 sm:p-5'
  >
    <div className='min-w-0 flex-1'>
      <p className='font-semibold text-text-strong'>이 책 정보 보기</p>
      <p className='mt-1 flex flex-wrap items-center gap-x-2 text-sm text-text-subtle'>
        {avgRating !== null && (
          <>
            <span className='flex items-center gap-1'>
              <Star
                aria-hidden='true'
                className='size-3.5 fill-chart-4 text-chart-4'
              />
              평균 {avgRating.toFixed(1)}
            </span>
            <span aria-hidden='true'>·</span>
          </>
        )}
        {completedCount > 0 && (
          <>
            <span>{completedCount}명이 완독</span>
            <span aria-hidden='true'>·</span>
          </>
        )}
        <span>읽은 사람의 한 줄</span>
      </p>
    </div>
    <ArrowRight
      aria-hidden='true'
      className='size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5'
    />
  </Link>
);
