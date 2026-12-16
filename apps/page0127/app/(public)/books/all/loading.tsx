import { Skeleton } from '@repo/ui';
import { PageContainer } from '@repo/ui';

import { BookLoading } from '@/shared/ui/BookLoading';

import { CatalogGridSkeleton } from '@/widgets/book/ui/CatalogGridSkeleton';

/**
 * /books/all 라우트 로딩 UI
 *
 * 학습 포인트:
 * - page.tsx의 6개 await가 끝나기 전까지 즉시 노출
 * - 실제 페이지와 동일한 헤더 + 그리드 + 페이지네이션 외곽 유지
 * - 그리드 컬럼 수도 실제와 동일하게 (sm:3, md:4, lg:5, xl:6)
 */
export default function Loading() {
  return (
    <PageContainer>
      {/*
        Header

        ⚠️ 스켈레톤도 375px 안에 들어와야 한다. 예전에는 부제목이 `w-80`(320px) 고정이라
        정렬 버튼 자리(128px)와 합쳐 448px이 되어 **로딩 동안만 가로 스크롤이 생겼다.**
        목록이 뜨면 사라지므로 눈으로는 잡기 어렵다(실측으로 발견).
        폭을 최대치로만 두고 좁은 화면에서는 줄어들게 한다.
      */}
      <div className='mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
        <div className='min-w-0 flex-1 space-y-2'>
          <Skeleton className='h-9 w-full max-w-56' />
          <BookLoading
            label='도서를 불러오는 중…'
            className='justify-start'
            delayed
          />
        </div>
        <div className='flex shrink-0 gap-2'>
          <Skeleton className='h-9 w-16' />
          <Skeleton className='h-9 w-16' />
        </div>
      </div>

      {/* Book Grid — 한 페이지 limit이 24라 12개(2·3·4·6열 모두 꽉 찬 줄) 그려두면 첫 화면 충분. 열 구성은 page.tsx 와 같게 */}
      <CatalogGridSkeleton />

      {/* Pagination */}
      <div className='mt-12 flex justify-center gap-2'>
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className='h-9 w-9' />
        ))}
      </div>
    </PageContainer>
  );
}
