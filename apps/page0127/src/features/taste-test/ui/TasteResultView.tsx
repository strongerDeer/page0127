import { Suspense } from 'react';

import Image from 'next/image';

import { type TasteTestResult } from '@/entities/taste-test';

import { ChapterTitle } from './ChapterTitle';
import { DescText } from './DescText';
import { PairCard } from './PairCard';
import { ResultChecks } from './ResultChecks';
import {
  ResultActions,
  ResultEyebrow,
  ResultTagNotes,
  ResultTags,
  ResultTopActions,
} from './ResultPersonal';

import type { TasteCover } from '../api/getTasteTestCovers';

import styles from './TasteBook.module.css';

type TasteResultViewProps = {
  result: TasteTestResult;
  covers: Record<string, TasteCover>;
  isLoggedIn?: boolean;
};

/**
 * 테스트 결과 한 쪽 — 책을 펼친 한 면처럼(HJ 12/3 "책 느낌 들게").
 *
 * - 왼쪽 제본선 그늘, 장 제목 앞 짧은 선, 본문은 연필 밑줄(굵게)·민트 형광펜(이 타입 한마디)
 * - 책장 풍경은 책 속 인용처럼 왼쪽 줄
 * - 맨 아래 쪽 번호 줄 "page0127. · 독서 성향 테스트"
 * 서버 컴포넌트 — 꼬리표·고른 책·버튼만 주소 ?a= 를 읽는 클라이언트 조각(Suspense)이다.
 */
export const TasteResultView = ({
  result,
  covers,
  isLoggedIn = false,
}: TasteResultViewProps) => (
  <article
    className={`rounded-3xl border border-line-soft bg-card p-5 pl-6 shadow-sm sm:p-8 sm:pl-10 ${styles.page}`}
  >
    <Suspense
      fallback={
        <p className='text-xs font-semibold tracking-[0.08em] text-primary'>
          나의 독서 성향
        </p>
      }
    >
      <ResultEyebrow slug={result.slug} />
    </Suspense>
    <Image
      src={result.image}
      alt=''
      aria-hidden
      width={176}
      height={176}
      unoptimized
      priority
      className='mx-auto mt-3 size-40 object-contain drop-shadow-[0_10px_18px_rgba(20,41,78,0.16)] sm:size-44'
    />
    <p className='mt-4 flex items-center gap-1.5 text-sm font-semibold text-text-subtle'>
      <span
        aria-hidden
        className='size-2 rounded-full'
        style={{ backgroundColor: result.color }}
      />
      {result.family}
    </p>
    <h1 className='heading-1 mt-1 break-keep text-text-strong'>
      {result.name}
    </h1>
    <Suspense>
      <ResultTags slug={result.slug} />
      <ResultTopActions slug={result.slug} name={result.name} />
    </Suspense>

    <p className='mt-6 text-[1.0625rem] leading-[1.9] break-keep text-text-body'>
      <DescText desc={result.desc} />
    </p>

    <section className='mt-9'>
      <ChapterTitle>몇 개나 맞나요? 맞는 걸 눌러 보세요</ChapterTitle>
      <ResultChecks checks={result.checks} />
    </section>

    <section className='mt-7'>
      <ChapterTitle>이 타입의 책장 풍경</ChapterTitle>
      <blockquote
        className={`mt-3 text-[0.98rem] leading-[1.85] break-keep text-text-body ${styles.quote}`}
      >
        {result.scene}
      </blockquote>
    </section>

    <Suspense>
      <ResultTagNotes slug={result.slug} covers={covers} />
    </Suspense>

    <section className='mt-9'>
      <ChapterTitle>책장 궁합</ChapterTitle>
      <div className='mt-3 grid gap-2.5'>
        <PairCard label='잘 맞는 책장' {...result.match} />
        <PairCard label='서로 추천해 주면 좋은 책장' {...result.swap} />
      </div>
    </section>

    <Suspense>
      <ResultActions
        slug={result.slug}
        name={result.name}
        isLoggedIn={isLoggedIn}
      />
    </Suspense>

    <p
      className={`mt-8 flex justify-between pt-3 text-[11px] text-text-subtle ${styles.folio}`}
    >
      <span>page0127.</span>
      <span>독서 성향 테스트</span>
    </p>
  </article>
);
