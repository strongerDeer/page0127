import Link from 'next/link';

import { ArrowUpRight, ChevronDown, Plus } from 'lucide-react';

import type { TypingBookInfo } from '@/entities/typing';

/**
 * 필사하는 책(『어린 왕자』·『크리스마스 캐럴』) 정보 + 자주 묻는 질문 한 카드 (서버 컴포넌트) — 짧게(HJ 11/25 "너무 긴가..?").
 *
 * 소개 두 줄 + 기본 정보 + 서점 링크. 검색엔진이 읽을 글은 이 카드와 FAQ 가 맡는다.
 * 서점 링크(storeUrl)·ISBN 이 비어 있으면 그 버튼은 그리지 않는다.
 * "내 서재에 담기"는 기존 담기 화면(/books/add?isbn=&title=)으로 보낸다 — 검색 없이 그 책 폼이 열린다.
 * 비회원은 담기 화면이 로그인으로 돌려보낸다.
 */
export const TypingBookIntro = ({ book }: { book: TypingBookInfo }) => {
  const addHref = book.isbn
    ? `/books/add?${new URLSearchParams({ isbn: book.isbn, title: book.title })}`
    : null;
  return (
    <section
      aria-labelledby='typing-book-intro'
      className='flex flex-col gap-4 rounded-2xl border border-line-soft bg-card p-5 sm:p-6'
    >
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8'>
        <div className='flex flex-col gap-2'>
          <h2
            id='typing-book-intro'
            className='text-lg font-bold text-text-strong'
          >
            『{book.title}』는 어떤 책인가요
          </h2>
          <p className='text-sm leading-relaxed text-text-body'>{book.intro}</p>
          <dl className='flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-subtle'>
            {book.facts.map((f) => (
              <div key={f.label} className='flex gap-1'>
                <dt>{f.label}</dt>
                <dd className='font-bold text-text-body'>{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {(book.storeUrl || addHref) && (
          <div className='flex shrink-0 gap-2'>
            {book.storeUrl && (
              <a
                href={book.storeUrl}
                target='_blank'
                rel='noopener noreferrer'
                className='inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-line-soft bg-card px-4 py-2.5 text-sm font-bold text-text-strong hover:bg-accent sm:flex-none'
              >
                YES24에서 보기
                <ArrowUpRight aria-hidden className='size-4' />
              </a>
            )}
            {addHref && (
              <Link
                href={addHref}
                className='inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 sm:flex-none'
              >
                <Plus aria-hidden className='size-4' />내 서재에 담기
              </Link>
            )}
          </div>
        )}
      </div>

      {/* 자주 묻는 질문 — 다 접어 둔다. 답은 처음 HTML 에 있어 검색엔진은 읽는다(JSON-LD 와 같은 배열) */}
      <div className='border-t border-line-soft pt-2'>
        <h3 className='sr-only'>자주 묻는 질문</h3>
        {book.faq.map((faq) => (
          <details key={faq.question} className='group'>
            <summary className='flex cursor-pointer list-none items-center justify-between gap-4 py-2.5 text-sm text-text-body hover:text-text-strong [&::-webkit-details-marker]:hidden'>
              {faq.question}
              <ChevronDown
                aria-hidden
                className='size-4 shrink-0 text-text-subtle transition-transform group-open:rotate-180'
              />
            </summary>
            <p className='pb-3 text-sm leading-relaxed text-text-subtle'>
              {faq.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
};
