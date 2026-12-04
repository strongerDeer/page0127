import { BookCover } from '@repo/ui';

import { toCoverSource } from '@/entities/book';

import type { TasteEvidence } from '@/entities/taste-analysis/types';

/**
 * 서재 맨 위 성향 이름 아래 — "왜 이런 이름이 붙었는지" 근거 책 세 권과 그 책에서 읽은 결 한 줄씩.
 *
 * 왜(2026-12-04 HJ, 스레드 의견 "그 한 줄 아래 왜 그런 말이 나왔는지 책 두세 권"):
 * 이름만 있으면 운세처럼 읽힌다. 방문자가 실제로 보는 곳은 서재라, 근거도 여기 있어야 한다.
 *
 * 방문자에게는 공개 책만 온다(get_public_taste_history 가 거른다) — 이 컴포넌트는 거르지 않는다.
 * AI 설명 전문은 일부러 보이지 않는다: 분석엔 비공개 책도 들어가 숨긴 책 제목이 글에 섞일 수 있다.
 * 근거 한 줄(reason)은 그 책에만 붙은 말이라 책이 공개면 같이 보여도 된다.
 */
export const TasteEvidenceStrip = ({
  evidence,
}: {
  evidence: TasteEvidence[];
}) => {
  const books = evidence.slice(0, 3);
  if (books.length === 0) return null;

  // 자리를 적게 — 표지는 작은 썸네일, 책 한 권이 한 줄(HJ 12/4 "너무 자리 차지를 많이 한다")
  return (
    <section aria-label='이 성향의 근거가 된 책' className='mt-3 w-full'>
      <p className='text-xs text-text-body'>이 책들을 읽고 붙은 이름이에요</p>
      <ul className='mt-1.5 space-y-1'>
        {books.map((book) => (
          <li key={book.book_id} className='flex items-center gap-2'>
            <span className='relative h-7 w-5 shrink-0 overflow-hidden rounded-[2px]'>
              <BookCover
                {...toCoverSource(book)}
                title={book.title}
                decorative
                size='fill'
                sizes='20px'
              />
            </span>
            <p className='min-w-0 truncate text-sm text-text-body'>
              <span className='font-semibold text-text-strong'>
                {book.title}
              </span>
              <span className='text-text-subtle'> · </span>
              {book.reason}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
};
