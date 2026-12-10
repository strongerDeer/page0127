import Link from 'next/link';

import { ArrowRight } from 'lucide-react';

import { BookPublicStats } from './BookDetailLayout';

import type { BookPublicStatsData } from './BookDetailLayout';

type BookInfoLinkCardProps = {
  href: string;
  stats: BookPublicStatsData | null;
};

/**
 * 기록 페이지 → 책 정보 페이지로 가는 카드 (2026-12-09 HJ D안).
 *
 * 기록 페이지는 "한 사람의 기록", 책 정보는 "책 한 권"(평균 별점·읽은 사람의 한 줄·예스24).
 * 예전엔 두 페이지가 서로 이어지지 않아 같은 책 페이지가 둘인 것처럼 헷갈렸다.
 */
export const BookInfoLinkCard = ({ href, stats }: BookInfoLinkCardProps) => (
  <Link
    href={href}
    prefetch={false}
    className='group flex items-center gap-3 rounded-2xl border border-line bg-card p-4 transition-colors hover:border-primary/40 sm:p-5'
  >
    <div className='min-w-0 flex-1'>
      <p className='font-semibold text-text-strong'>이 책 정보 보기</p>
      {stats && stats.completedCount > 0 ? (
        <BookPublicStats stats={stats} />
      ) : (
        <p className='mt-1 text-sm text-text-subtle'>다른 리더의 한줄평 보기</p>
      )}
    </div>
    <ArrowRight
      aria-hidden='true'
      className='size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5'
    />
  </Link>
);
