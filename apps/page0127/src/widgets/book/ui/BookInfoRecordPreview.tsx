'use client';

import { useState } from 'react';

import Image from 'next/image';

import { Button, isPreOptimizedImageSrc } from '@repo/ui';
import { Star } from 'lucide-react';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { RATING_MAX } from '@/entities/book';
import { stripSubtitle } from '@/entities/book/model/bookMetaTitle';
import { isSpineShaped } from '@/entities/book/model/spineShape';
import { toSpineSource } from '@/entities/book/model/spineSource';
import { SPINE_TONE_COLORS, spineTone } from '@/entities/book/model/spineTone';
import { useCurrentUserContext } from '@/entities/user';

import { toRecordBookPath } from '../model/recordBookPath';
import { useGuestWish } from './AddToLibraryButton';

import type { GlobalBook } from '@/entities/book';

/** 견본 별점 — 4개만 채워 "별점을 남기는 자리"라는 것만 보여 준다(실제 평가 아님) */
const SAMPLE_STARS = 4;

/**
 * 이 책 옆에 선 이웃 책등(견본) — 높이만 조금씩 달리해 책장처럼 보이게 한다.
 * 색은 서재 책등과 같은 톤 목록에서 고르되, 이 책보다 흐리게 둬서 주인공이 드러나게 한다.
 */
const NEIGHBOR_SPINES = [
  { tone: 1, height: 'h-[78%]' },
  { tone: 4, height: 'h-[88%]' },
  { tone: 2, height: 'h-[72%]' },
  // ← 이 자리에 이 책이 꽂힌다
  { tone: 5, height: 'h-[84%]' },
  { tone: 3, height: 'h-[76%]' },
] as const;

const NeighborSpine = ({ tone, height }: { tone: number; height: string }) => (
  <li
    aria-hidden='true'
    className={`${height} w-5 shrink-0 rounded-sm opacity-50`}
    style={{
      backgroundColor: SPINE_TONE_COLORS[tone % SPINE_TONE_COLORS.length],
    }}
  />
);

/** 책등 이미지가 없을 때 — 서재 책장과 같은 규칙(책마다 고정된 색 + 세로 제목) */
const TextSpine = ({ isbn, title }: { isbn: string; title: string }) => (
  <span
    className='flex h-full w-7 items-center justify-center overflow-hidden rounded-sm px-0.5 py-2'
    style={{ backgroundColor: SPINE_TONE_COLORS[spineTone(isbn)] }}
  >
    <span className='h-full overflow-hidden text-ellipsis whitespace-nowrap text-[10px] font-medium leading-tight tracking-wide text-[#1f1d1a] [writing-mode:vertical-rl]'>
      {title}
    </span>
  </span>
);

/**
 * 이 책의 책등 — YES24 작은 사본 → 저장된 사본 → 색 책등 순서로 내려간다.
 * YES24 는 책등 없는 상품에도 회색 대체 그림(420x600)을 200 으로 주므로,
 * 불러온 그림이 책등 모양(폭/높이 ≤ 0.3)이 아니면 다음 후보로 넘긴다 — PublicBookShelf 와 같은 판정.
 */
const BookSpine = ({ book }: { book: GlobalBook }) => {
  const { src, fallbackSrc } = toSpineSource(book);
  const candidates = [src, fallbackSrc].filter((v): v is string => !!v);
  const [index, setIndex] = useState(0);
  const current = candidates[index];

  if (!current) return <TextSpine isbn={book.isbn} title={book.title} />;

  return (
    <Image
      src={current}
      alt=''
      aria-hidden='true'
      width={30}
      height={150}
      // 원격 책등은 미리 줄인 사본이라 변환을 거치지 않는다(PublicBookShelf 와 같음)
      unoptimized={isPreOptimizedImageSrc(current)}
      onError={() => setIndex((i) => i + 1)}
      onLoad={(event) => {
        if (!isSpineShaped(event.currentTarget)) setIndex((i) => i + 1);
      }}
      className='h-full w-auto rounded-sm object-contain shadow-sm'
    />
  );
};

/** 오늘 날짜 "2026.12.04" — 견본 카드의 완독일 자리 */
const formatToday = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('.');

/**
 * 책 상세 C안의 B 단계 — "이 책을 기록하면 이렇게 남아요" 미리보기 카드 (HJ, 2026-12-04).
 *
 * 왜 있나: 아직 아무도 한 줄평을 남기지 않은 책은 방문자에게 다른 서점과 같은 정보(표지·소개)만
 * 보였다. "가입하면 뭘 할 수 있는지"를 첫 화면(표지 아래)에서 그림으로 보여 준다.
 * 내용은 견본이라 실제 리더 기록처럼 보이지 않게 회색 자리 표시 문구로만 채운다.
 *
 * 언제 보이나: 비로그인 + 서버가 "공개 한 줄평 0개"라고 넘긴 책(show).
 * 로그인 여부는 브라우저에서 판단한다 — 페이지가 ISR(CDN 캐시)이라 서버에서 쿠키를 읽지 않는다.
 * 확인 중(undefined)에도 그린다(2026-12-07 CLS) — 예전엔 손님으로 확인된 뒤에 끼워 넣어 책 소개가
 * 480px 밀렸다. 로그인 쿠키가 있으면 data-guest-only 라 첫 페인트부터 CSS 로 숨겨져(hasAuthCookie.ts
 * AUTH_HINT_SCRIPT) 로그인 사용자에게도 번쩍이거나 당겨지지 않는다.
 *
 * 버튼 두 개 (HJ B안 2026-12-04) — 견본은 별점·완독일인데 버튼이 '읽고 싶어요' 담기 하나라 어긋났다.
 * - 읽은 책이에요 → 기록 폼(/books/add). 로그인이 필요하면 미들웨어가 로그인 뒤 같은 폼으로 돌려보낸다
 * - 아직이에요 → 상단 "읽고 싶어요"와 같은 흐름(useGuestWish) — 새 저장 로직 없음
 */
export const BookInfoRecordPreview = ({
  book,
  show,
}: {
  book: GlobalBook;
  show: boolean;
}) => {
  const { currentUser } = useCurrentUserContext();
  const handleStart = useGuestWish(book);
  // 렌더 중 new Date() 를 부르지 않는다 — 처음 그릴 때 한 번만
  const [today] = useState(() => formatToday(new Date()));

  if (!show || currentUser) return null;

  const thisSpine = (
    <li key='this-book' className='h-full shrink-0'>
      <BookSpine book={book} />
    </li>
  );

  return (
    <section
      data-guest-only
      aria-labelledby='record-preview-heading'
      className='rounded-2xl border border-line bg-sunken p-4 sm:p-5'
    >
      <h2 id='record-preview-heading' className='font-medium text-text-strong'>
        이 책을 기록하면 이렇게 남아요
      </h2>

      {/* 내 책장 견본 — 이웃 책등 사이에 이 책 책등이 꽂힌다 */}
      <figure className='mt-4'>
        <ul className='flex h-28 items-end gap-1 border-b-8 border-primary/25 px-2'>
          {NEIGHBOR_SPINES.slice(0, 3).map((s) => (
            <NeighborSpine key={s.tone} {...s} />
          ))}
          {thisSpine}
          {NEIGHBOR_SPINES.slice(3).map((s) => (
            <NeighborSpine key={s.tone} {...s} />
          ))}
        </ul>
        <figcaption className='mt-2 text-xs text-text-subtle'>
          내 책장에 꽂힌 『{stripSubtitle(book.title)}』
        </figcaption>
      </figure>

      {/* 기록 카드 견본 — 별점·완독일·한 줄평·책 속의 한 줄 자리 */}
      <div
        aria-label='기록 카드 견본'
        className='mt-4 space-y-2 rounded-xl bg-background p-4 text-sm'
      >
        <p className='flex items-center gap-1.5 text-text-body'>
          <span
            className='flex'
            role='img'
            aria-label={`별점 ${RATING_MAX}점 중 ${SAMPLE_STARS}점 견본`}
          >
            {Array.from({ length: RATING_MAX }, (_, i) => (
              <Star
                key={i}
                aria-hidden='true'
                className={`size-3.5 ${
                  i < SAMPLE_STARS ? 'fill-chart-4 text-chart-4' : 'text-line'
                }`}
              />
            ))}
          </span>
          <span className='tabular-nums'>· {today} 완독</span>
        </p>
        <p className='text-text-subtle'>한 줄평: 이 책을 한 줄로 남긴다면?</p>
        <p className='border-l-2 border-line pl-3 text-text-subtle'>
          책 속의 한 줄을 적어 두면 &lsquo;오늘의 문장&rsquo;처럼 다시 꺼내 봐요
        </p>
      </div>

      {/* 읽은 사람·아직인 사람 둘 다 길이 있게 — 기록이 이 카드의 주인공이라 앞에 채운 버튼 */}
      <div className='mt-4 grid grid-cols-2 gap-2'>
        <Button asChild className='h-auto flex-col gap-0.5 py-2.5'>
          <IntentPrefetchLink href={toRecordBookPath(book)}>
            <span className='text-xs font-normal opacity-80'>
              읽은 책이에요
            </span>
            기록하기
          </IntentPrefetchLink>
        </Button>
        <Button
          variant='outline'
          className='h-auto flex-col gap-0.5 py-2.5'
          onClick={handleStart}
        >
          <span className='text-xs font-normal text-text-subtle'>
            아직이에요
          </span>
          읽고 싶어요
        </Button>
      </div>
      <p className='mt-2 text-center text-xs text-text-subtle'>
        가입하면 바로 이 책 기록·담기로 이어져요
      </p>
    </section>
  );
};
