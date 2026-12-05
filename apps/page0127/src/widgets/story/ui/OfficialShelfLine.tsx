import { BookCover, Button } from '@repo/ui';
import { ArrowRight } from 'lucide-react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { MINT_BUTTON_CLASS } from '@/shared/ui/mintButton';

import { toCoverSource } from '@/entities/book';

import type { getStoryBook } from '../api/getStoryBook';

type OfficialShelfLineProps = {
  /** 공식 서재의 그 책 상세 주소 — getOfficialShelfBookHref */
  href: string;
  bookTitle: string;
  author: string;
  book: Awaited<ReturnType<typeof getStoryBook>>;
};

/**
 * 글 끝 "이 책은 공식 서재에 꽂혀 있어요" 한 줄 (2026-12-05 HJ C안, 서버 컴포넌트).
 * 글을 다 읽은 사람에게 그 책이 꽂힌 서재(별점·밑줄 문장)로 가는 길. 서재에 없으면 그리지 않는다.
 */
export const OfficialShelfLine = ({
  href,
  bookTitle,
  author,
  book,
}: OfficialShelfLineProps) => (
  <aside className='flex items-center gap-3 border-t border-line-soft pt-5'>
    <div className='w-11 shrink-0'>
      <BookCover
        {...(book ? toCoverSource(book) : { src: null, fallbackSrc: null })}
        title={bookTitle}
        author={author}
        size='full'
        sizes='44px'
        alt=''
      />
    </div>
    <div className='min-w-0 flex-1'>
      <p className='text-sm font-semibold break-keep text-text-strong'>
        이 책은 공식 서재에 꽂혀 있어요
      </p>
      <p className='mt-0.5 text-xs break-keep text-text-subtle'>
        별점·밑줄 문장까지 page0127. 서재에서
      </p>
    </div>
    <Button asChild size='sm' variant='outline' className={MINT_BUTTON_CLASS}>
      <CtaLink href={href} location='story_official_library'>
        서재로
        <ArrowRight aria-hidden className='h-4 w-4' />
      </CtaLink>
    </Button>
  </aside>
);
