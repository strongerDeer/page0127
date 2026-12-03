'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { Button, CoverImage } from '@repo/ui';
import { ArrowRight, RotateCcw } from 'lucide-react';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { TASTE_TEST_HOME_PATH } from '@/shared/lib/experiment/heroVariant';

import { TASTE_TAGS } from '@/entities/taste-test';

import { ShareButton } from '@/features/share';

import { readPersonalResult } from '../lib/answerParam';
import { ChapterTitle } from './ChapterTitle';

import type { TasteCover } from '../api/getTasteTestCovers';

/** 주소의 ?a= 로 "내가 방금 푼 결과"인지 — 공유 링크로 온 사람은 null */
const usePersonal = (slug: string) => {
  const params = useSearchParams();
  return readPersonalResult(params.get('a'), slug);
};

/** 이름 아래 꼬리표 3개 — 내가 푼 결과일 때만 */
export const ResultTags = ({ slug }: { slug: string }) => {
  const personal = usePersonal(slug);
  if (!personal?.tags.length) return null;
  return (
    <ul className='mt-3 flex flex-wrap gap-1.5' aria-label='나의 꼬리표'>
      {personal.tags.map((t) => (
        <li
          key={t}
          className='rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-primary'
        >
          {TASTE_TAGS[t].label}
        </li>
      ))}
    </ul>
  );
};

/** 꼬리표 풀이 + 끌린 책 — 내가 푼 결과일 때만.
 * 테스트에서 고른 책은 읽은 책이 아니라 끌린 책이라 '책장' 말을 쓰지 않고, 어디에도 담지 않는다(HJ 12/3) */
export const ResultTagNotes = ({
  slug,
  covers,
}: {
  slug: string;
  /** 고른 책 표지(책 제목 → 주소). 없는 책은 제목 카드 */
  covers: Record<string, TasteCover>;
}) => {
  const personal = usePersonal(slug);
  if (!personal) return null;
  return (
    <>
      {personal.tags.length > 0 && (
        <section className='mt-8'>
          <ChapterTitle>꼬리표 풀이</ChapterTitle>
          <ul className='mt-3 grid gap-2.5'>
            {personal.tags.map((t) => (
              <li key={t} className='break-keep text-[0.95rem] text-text-body'>
                <b className='mr-1.5 text-primary'>{TASTE_TAGS[t].label}</b>
                {TASTE_TAGS[t].desc}
              </li>
            ))}
          </ul>
        </section>
      )}
      {personal.books.length > 0 && (
        <section className='mt-8'>
          <ChapterTitle>테스트에서 끌린 책</ChapterTitle>
          <ul className='mt-4 flex flex-wrap gap-x-6 gap-y-5 sm:gap-x-10'>
            {personal.books.map((b) => {
              const cover = covers[b.title];
              const plain = (
                <span className='flex aspect-2/3 w-full items-start rounded-md bg-sunken p-2 text-xs font-semibold break-keep text-text-body'>
                  {b.title}
                </span>
              );
              return (
                <li key={b.title} className='w-[72px] sm:w-24'>
                  <span className='block rounded-md shadow-md ring-1 ring-text-strong/10'>
                    {cover?.src ? (
                      <CoverImage
                        src={cover.src}
                        fallbackSrc={cover.fallbackSrc}
                        alt=''
                        width={120}
                        height={180}
                        fallback={plain}
                        className='aspect-2/3 h-auto w-full rounded-md object-cover'
                      />
                    ) : (
                      plain
                    )}
                  </span>
                  <p className='mt-2 line-clamp-2 text-xs font-semibold break-keep text-text-strong sm:text-sm'>
                    {b.title}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
};

type ResultActionsProps = { slug: string; name: string };

/**
 * 결과 아래 버튼 — 내가 푼 결과면 "내 책장 만들기"(→ 홈 3권 고르기)·공유·다시 하기,
 * 공유 링크로 온 사람이면 "나도 테스트 하기"가 먼저다.
 */
export const ResultActions = ({ slug, name }: ResultActionsProps) => {
  const personal = usePersonal(slug);

  if (!personal) {
    return (
      <div className='mt-8 grid gap-2.5'>
        <Button asChild size='lg' className='w-full gap-2'>
          <Link href='/taste-test?from=taste_share'>
            나도 테스트 하기
            <ArrowRight aria-hidden className='size-4' />
          </Link>
        </Button>
        <p className='text-center text-xs text-text-subtle'>
          12문항 · 1분이면 끝나요
        </p>
      </div>
    );
  }

  return (
    <div className='mt-8 grid gap-2.5'>
      <p className='break-keep text-center text-sm text-text-body'>
        테스트는 맛보기예요. 읽은 책을 꽂으면 내 책장이 진짜 성향을 말해 줘요.
      </p>
      <Button asChild size='lg' className='w-full gap-2'>
        <Link
          href={TASTE_TEST_HOME_PATH}
          onClick={() =>
            trackEvent('cta_click', {
              location: 'taste_test_join',
              label: '내 책장 만들기',
              type: slug,
            })
          }
        >
          내 책장 만들고 진짜 성향 보기
          <ArrowRight aria-hidden className='size-4' />
        </Link>
      </Button>
      <ShareButton
        path={`/taste-test/${slug}`}
        title={`나는 ‘${name}’래. 너는? | page0127.`}
        location='taste_test'
        label='결과 공유하기'
        className='h-10 w-full'
      />
      <Button asChild variant='ghost' size='lg' className='w-full gap-2'>
        <Link href='/taste-test'>
          <RotateCcw aria-hidden className='size-4' />
          다시 하기
        </Link>
      </Button>
    </div>
  );
};
