import Link from 'next/link';

import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui';
import { BookCover, ReadCountBadge } from '@repo/ui';
import { Globe, Lock, Star } from 'lucide-react';

import { RECORD_SURFACE_CLASS } from '@/shared/ui/recordSurface';

import { formatCompletedWhen, isRated, toCoverSource } from '@/entities/book';
import { formatBookCategory } from '@/entities/book/model/bookFacts';
import { BookSourceCredit } from '@/entities/book/ui/BookSourceCredit';

import { REVIEW_LABELS } from '@/features/book-review/model/review';

import { BookStreamSection } from './BookStreamSection';

import type { Book } from '@/entities/book';

const STATUS_TEXT: Record<Book['status'], string> = {
  completed: '완독',
  reading: '읽는 중',
  want_to_read: '읽고 싶은 책',
};

type BookDetailContentProps = {
  book: Book;
  /**
   * 소유자 본인이 보는 화면인지.
   * true일 때만 '나만의 메모'와 공개/비공개 배지를 노출한다.
   * (공개 서재 방문자에게는 사적 메모와 공개 여부를 감춘다)
   */
  isOwner?: boolean;
  /**
   * 이 기록이 몇 회독인지. 저장된 `book.read_count` 는 등록 시점에 정해져
   * 재독을 놓친 경우 1 로 남으므로, 회독 목록에서 센 번호를 받아 쓴다
   * (entities/book/model/numberReadings.ts). 없으면 저장값으로 떨어진다.
   */
  readCount?: number;
  /**
   * 남의 책을 볼 때 배지 아래에 놓는 행동("나도 읽었어요").
   * 이 위젯은 표시만 맡고, 무엇을 할지는 페이지가 정해 넘긴다.
   */
  visitorAction?: React.ReactNode;
  /**
   * 주인에게만 넣는 "내가 모은 문장" 칸. 문장 조회는 페이지가 주인일 때만 하고
   * 여기는 자리만 내준다 — 공개 상세와 같이 쓰는 위젯이 사적 데이터를 직접 읽지 않게.
   */
  quotesSlot?: React.ReactNode;
  /**
   * 기록 아래, 책 소개 위에 놓는 "이 책" 칸 — 책 이야기 카드·책 정보 링크(2026-12-09 HJ D안).
   * 공용 책(global_books)을 찾는 일은 페이지가 하고 여기는 자리만 내준다.
   */
  bookInfoSlot?: React.ReactNode;
};

/**
 * 도서 상세 표시 본문 (Server Component)
 *
 * 내 서재 상세(/books/[id])와 공개 서재 상세(/[username]/[bookId])가 공유한다.
 * 소유자 액션(수정·삭제·목록으로)은 각 페이지가 자기 헤더에서 담당하고,
 * 여기서는 '책 정보 표시'만 책임진다.
 */
export const BookDetailContent = ({
  book,
  isOwner = false,
  readCount = book.read_count,
  visitorAction,
  quotesSlot,
  bookInfoSlot,
}: BookDetailContentProps) => {
  // "분야 · 쪽수" — 책 정보 페이지(/books/info)의 같은 줄과 같은 규칙
  const category = formatBookCategory(book.category);
  const factLine = [
    category,
    book.page_count ? `${book.page_count.toLocaleString('ko-KR')}쪽` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const completedWhen = formatCompletedWhen(book);
  const readPeriod = [
    book.start_date && `시작 ${book.start_date}`,
    completedWhen && `완독 ${completedWhen}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <Card>
        <CardContent className='p-6'>
          {/* 모바일은 표지 위·글 아래로 쌓는다. 표지(224px 고정) 옆에 글을 두면
              390px 화면에서 제목 칸이 70~150px 로 짓눌리고, 배지가 많은 책은
              문서가 가로로 넘쳤다(2026-10-11 운영 449px). sm(640px)부터 나란히. */}
          <div className='flex flex-col items-center gap-6 sm:flex-row sm:items-start'>
            {/* 셰이프가 없었다 — BookCover 로 바꾸며 도메인 셰이프를 입혔다.
                표지를 크게 놓는 자리라 대체 조판의 글자도 키운다 */}
            <div className='relative h-72 w-48 flex-shrink-0 sm:h-80 sm:w-56'>
              <BookCover
                {...toCoverSource(book)}
                title={book.title}
                author={book.author}
                size='fill'
                // 부모 폭(모바일 w-48, sm 부터 w-56)을 알려 준다. 빼면 100vw 로
                // 계산해 넓은 화면에서 필요 이상으로 큰 후보를 고른다.
                sizes='(min-width: 640px) 224px, 192px'
                large
                // 이 표지가 상세 화면의 LCP 다(2026-11-16 CI 실측, 모바일 4.0~4.7초).
                // 기본 lazy 면 레이아웃이 끝난 뒤에야 요청을 시작한다 → 먼저·높은 우선순위로 받는다.
                priority
              />
            </div>

            <div className='w-full min-w-0 flex-1 space-y-4'>
              {/* 책 정보 줄은 /books/info 와 같은 모양으로(2026-12-09 HJ "쪽수 같은 건 동일하게") —
                  제목 · 부제 · 저자 · "출판사 · 출간일" · "분야 · 쪽수" · 출처 */}
              <div>
                <h1 className='heading-1'>{book.title}</h1>
                {/* 부제는 제목보다 작게 — 제목 덩어리로 묶이되 저자 줄과 경쟁하지 않게 */}
                {book.sub_title && (
                  <p className='mt-1 text-sm text-text-subtle'>
                    {book.sub_title}
                  </p>
                )}
                <p className='mt-2 text-text-body'>{book.author}</p>
                <p className='text-sm text-text-subtle'>
                  {book.publisher}
                  {book.pub_date && ` · ${book.pub_date}`}
                </p>
                {factLine && (
                  <p className='text-sm text-text-subtle'>{factLine}</p>
                )}
                {/* 출처 표기는 약관상 의무다 — 지우지 말 것 */}
                <BookSourceCredit
                  source={book.source}
                  providerItemId={book.provider_item_id}
                  isbn={book.isbn}
                  className='mt-1 text-xs text-text-subtle'
                />
              </div>

              {/* 좁으면 배지가 찌그러지지 않고 다음 줄로 내려간다 */}
              <div className='flex flex-wrap items-center gap-3'>
                <span
                  className={`inline-block whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ${
                    book.status === 'completed'
                      ? 'bg-chart-3/15 text-primary'
                      : book.status === 'reading'
                        ? 'bg-accent text-accent-foreground'
                        : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {!isOwner && '책장 주인의 기록 · '}
                  {STATUS_TEXT[book.status]}
                </span>

                <ReadCountBadge readCount={readCount} />

                {/* 0("평가 안 함")은 별 배지를 걸지 않고, 인생책은 점수 대신 이름으로 보여준다 */}
                {isRated(book.rating) && (
                  <span className='flex items-center gap-1 text-lg font-medium text-text-strong'>
                    <Star className='h-4 w-4 fill-chart-4 text-chart-4' />
                    {book.is_life_book ? '인생책' : `${book.rating}점`}
                  </span>
                )}

                {/* 공개/비공개 배지는 소유자에게만 의미 있다 */}
                {isOwner && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm ${
                      book.is_public ? 'text-text-body' : 'text-text-subtle'
                    }`}
                  >
                    {book.is_public ? (
                      <Globe className='h-3.5 w-3.5' />
                    ) : (
                      <Lock className='h-3.5 w-3.5' />
                    )}
                    {book.is_public ? '공개' : '비공개'}
                  </span>
                )}
              </div>

              {isOwner &&
                book.catalog_review_status &&
                book.catalog_review_status !== 'approved' && (
                  <p className='rounded-lg bg-sunken p-3 text-sm'>
                    {REVIEW_LABELS[book.catalog_review_status]} · 승인 전에는
                    나에게만 보여요.{' '}
                    <Link
                      href='/books/requests'
                      className='text-primary underline'
                    >
                      내 등록 요청 확인
                    </Link>
                  </p>
                )}

              {visitorAction}

              {/* 이 사람이 읽은 기간 — 책 정보가 아니라 기록이라 배지 아래에 둔다 */}
              {readPeriod && (
                <p className='text-sm text-text-subtle'>{readPeriod}</p>
              )}

              {book.tags && book.tags.length > 0 && (
                <div className='flex flex-wrap gap-2'>
                  {book.tags.map((tag) => (
                    <span
                      key={tag}
                      className='rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground'
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {book.one_line_review && (
        <Card className={`mt-6 ${RECORD_SURFACE_CLASS}`}>
          <CardHeader>
            <CardTitle>한줄평</CardTitle>
          </CardHeader>
          <CardContent>
            <p className='text-foreground'>{book.one_line_review}</p>
          </CardContent>
        </Card>
      )}

      {/* 나만의 메모는 사적 기록 → 소유자에게만 보여준다 */}
      {isOwner && book.personal_memo && (
        <Card className={`mt-6 ${RECORD_SURFACE_CLASS}`}>
          <CardHeader>
            <CardTitle>나만의 메모</CardTitle>
          </CardHeader>
          <CardContent>
            <p className='whitespace-pre-wrap text-foreground'>
              {book.personal_memo}
            </p>
          </CardContent>
        </Card>
      )}

      {quotesSlot}

      {bookInfoSlot}

      {book.description && (
        <Card className='mt-6'>
          <CardHeader>
            <CardTitle>책 소개</CardTitle>
          </CardHeader>
          <CardContent>
            <p className='whitespace-pre-wrap text-foreground'>
              {book.description}
            </p>
          </CardContent>
        </Card>
      )}

      <BookStreamSection
        bookId={book.id}
        rating={book.rating}
        isLifeBook={book.is_life_book}
      />
    </>
  );
};
