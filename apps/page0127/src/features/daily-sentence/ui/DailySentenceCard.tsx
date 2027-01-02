import Link from 'next/link';

import { BookCover, Button } from '@repo/ui';
import { BookOpen, ChevronRight, Lock } from 'lucide-react';

import { formatSentenceSource } from '@/entities/daily-sentence';

import type { DailySentence } from '@/entities/daily-sentence';

import styles from './DailySentenceBook.module.css';

type DailySentenceCardProps = {
  /** 오늘 이미 펼친 문장 — 없으면 닫힌 책과 펼치기 버튼 */
  today: DailySentence | null;
  /** 오늘 문장의 "이 책 보러 가기" 주소(서버가 정한다) — 없으면 링크를 그리지 않는다 */
  todayBookHref?: string | null;
};

// 캘린더와 문장 노트에서 함께 쓰며, 뽑기는 서재의 /sentence 모달로 연다.
export const DailySentenceCard = ({
  today: sentence,
  todayBookHref: bookHref = null,
}: DailySentenceCardProps) => {
  return (
    <section aria-label='오늘의 문장' className='@container'>
      <div className='flex items-center justify-between gap-2'>
        <h4 className='text-base font-bold text-text-strong'>
          {sentence ? '오늘 펼친 문장' : '오늘의 문장'}
        </h4>
        <span className='inline-flex items-center gap-1 text-xs text-text-subtle'>
          <Lock className='size-3' aria-hidden />
          나만 보여요
        </span>
      </div>
      {sentence ? (
        <div className={styles.reveal} aria-live='polite'>
          <blockquote className='my-4 whitespace-pre-wrap break-keep text-base font-semibold leading-relaxed text-text-strong [overflow-wrap:anywhere]'>
            {sentence.text}
          </blockquote>
          <div className='flex items-center gap-3'>
            <SentenceBookCover sentence={sentence} href={bookHref} />
            <div className='min-w-0'>
              <p className='text-sm text-text-subtle'>
                {formatSentenceSource(sentence)}
              </p>
              {bookHref && (
                <Link
                  href={bookHref}
                  className='mt-1 inline-flex min-h-9 items-center gap-0.5 text-sm font-semibold text-primary hover:underline'
                >
                  이 책 보러 가기
                  <ChevronRight className='size-4' aria-hidden />
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className='mt-3 flex flex-col gap-4 @lg:flex-row @lg:items-center'>
          <div className='flex flex-1 items-center gap-4'>
            <svg
              aria-hidden
              viewBox='0 0 88 96'
              className='w-16 shrink-0 -rotate-6 @xs:w-20 drop-shadow-md'
            >
              <rect x='13' y='8' width='65' height='84' rx='6' fill='#b9cae0' />
              <rect x='11' y='6' width='65' height='84' rx='6' fill='#fffcf0' />
              <rect x='8' y='3' width='65' height='84' rx='5' fill='#183360' />
              <path d='M15 3v84' stroke='#476294' />
              <path d='M51 3h10v22l-5-4-5 4z' fill='#3ad1b4' />
              <g fill='#ffe5a7'>
                <path d='M30 20q0 5 5 5-5 0-5 5 0-5-5-5 5 0 5-5M42 14l1 2 2 1-2 1-1 2-1-2-2-1 2-1z' />
                <circle cx='59' cy='36' r='1' />
                <path d='M29 53a14 14 0 0 1 28 0' fill='#ffbd60' />
              </g>
              <path
                d='M22 53h42m-36 6h27m-18 6h21m-19 6h8'
                fill='none'
                stroke='#8ee3de'
                strokeWidth='2'
                strokeLinecap='round'
              />
            </svg>
            <div className='break-keep text-sm leading-relaxed text-text-body'>
              <p className='font-semibold text-text-strong'>
                매일 나를 위한 한 줄
              </p>
              <p className='mt-1 text-[13px] text-text-subtle'>
                펼친 문장은 캘린더에 책갈피로 남아요.
              </p>
            </div>
          </div>
          <Button asChild className='min-h-11 w-full rounded-xl @lg:w-auto'>
            <Link
              href='/sentence'
              scroll={false}
              aria-label='오늘의 문장 펼치기'
            >
              <BookOpen aria-hidden />
              문장 펼치기
            </Link>
          </Button>
        </div>
      )}
    </section>
  );
};

type SentenceBookCoverProps = {
  sentence: DailySentence;
  href: string | null;
};

/** 펼친 카드 왼쪽 표지 — 링크가 있으면 눌러서 책으로 간다(같은 곳을 가리키는 글 링크가 옆에 있어 탭 순서에서는 뺀다) */
const SentenceBookCover = ({ sentence, href }: SentenceBookCoverProps) => {
  const cover = (
    <BookCover
      src={sentence.cover_image}
      title={sentence.book_title}
      author={sentence.author}
      size='xs'
      small
      decorative
    />
  );

  return (
    <div className={`flex shrink-0 ${styles.reveal}`}>
      {href ? (
        <Link href={href} tabIndex={-1} aria-hidden>
          {cover}
        </Link>
      ) : (
        cover
      )}
    </div>
  );
};
