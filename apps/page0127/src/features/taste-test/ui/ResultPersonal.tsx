'use client';

import { useSyncExternalStore } from 'react';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { Button, CoverImage } from '@repo/ui';
import { ArrowRight, RotateCcw } from 'lucide-react';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { TASTE_BOOKS, TASTE_TAGS } from '@/entities/taste-test';

import { ShareSheetButton } from '@/features/share';

import {
  CLAIM_PARAM,
  readPersonalResult,
  toTasteJoinPath,
} from '../lib/answerParam';
import { readOwnResults, subscribeOwnResults } from '../lib/ownResult';
import { ChapterTitle } from './ChapterTitle';
import { ClaimTasteTestResult } from './ClaimTasteTestResult';

import type { TasteCover } from '../api/getTasteTestCovers';

/** 주소의 ?a= 로 계산한 결과(꼬리표·끌린 책) — 공유 버튼 링크(?a= 없음)로 온 사람은 null */
const usePersonal = (slug: string) => {
  const params = useSearchParams();
  return readPersonalResult(params.get('a'), slug);
};

/**
 * 이 결과를 누가 보고 있나(2026-12-04 HJ A안)
 * - none: ?a= 없음(공유 버튼 링크·타입 설명) → 나도 테스트 하기
 * - own: ?a= 가 있고 이 브라우저에서 푼 답 → 결과 저장·공유·다시 하기
 * - friend: ?a= 는 있지만 이 브라우저 표시가 없음(주소창을 복사해 보낸 링크) → 꼬리표는 보여 주고 나도 테스트 하기
 * - pending: 서버 렌더·첫 화면 — localStorage 를 아직 못 읽었다. 버튼 줄을 잠깐 비워 두어 엉뚱한 버튼이 번쩍이지 않게
 */
type ResultViewer = 'none' | 'own' | 'friend' | 'pending';

const useResultViewer = (slug: string): ResultViewer => {
  const param = useSearchParams().get('a');
  const personal = readPersonalResult(param, slug);
  // 서버 스냅숏은 null(모름) → 수화 직후 브라우저 값으로 한 번 다시 그린다
  const isOwn = useSyncExternalStore<boolean | null>(
    subscribeOwnResults,
    () => (param ? readOwnResults().includes(param) : false),
    () => null
  );
  if (!personal) return 'none';
  if (isOwn === null) return 'pending';
  return isOwn ? 'own' : 'friend';
};

/** 맨 위 작은 이름표 — 복사해 받은 링크면 '친구의' */
export const ResultEyebrow = ({ slug }: { slug: string }) => {
  const viewer = useResultViewer(slug);
  return (
    <p className='text-xs font-semibold tracking-[0.08em] text-primary'>
      {viewer === 'friend' ? '친구의 독서 성향' : '나의 독서 성향'}
    </p>
  );
};

/** 친구가 연 결과의 버튼 — 공유 버튼 링크(share)와 복사 링크(copy)를 GA 에서 나눠 센다 */
const MeTooButton = ({ entry }: { entry: string }) => (
  <>
    <Button asChild size='lg' className='w-full gap-2'>
      <Link href={`/taste-test?from=${entry}`}>
        나도 테스트 하기
        <ArrowRight aria-hidden className='size-4' />
      </Link>
    </Button>
    <p className='text-center text-xs text-text-subtle'>
      12문항 · 1분이면 끝나요
    </p>
  </>
);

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
          {/* 세 권(책 문항 수)을 같은 폭 3칸에 가운데 맞춘다(HJ 12/3 "가운데 정렬·정리") */}
          <ul className='mx-auto mt-4 grid max-w-md grid-cols-3 gap-4 sm:gap-8'>
            {personal.books.map((b) => {
              const cover = covers[b.title];
              // 표지가 없으면 테스트 문항과 같은 계열 색 카드에 제목
              const color = TASTE_BOOKS.find((t) => t.title === b.title)?.color;
              const plain = (
                <span
                  className='flex aspect-2/3 w-full items-start rounded-md bg-sunken p-2 text-left text-xs leading-snug font-bold break-keep text-white sm:text-sm'
                  style={color ? { backgroundColor: color } : undefined}
                >
                  {b.title}
                </span>
              );
              return (
                <li key={b.title} className='flex flex-col items-center'>
                  <span className='block w-full max-w-[104px] rounded-md shadow-md ring-1 ring-text-strong/10'>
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
                  <p className='mt-2 line-clamp-2 text-center text-xs font-semibold break-keep text-text-strong sm:text-sm'>
                    {b.title}
                  </p>
                  <p className='mt-0.5 truncate text-center text-[11px] text-text-subtle sm:text-xs'>
                    {b.author}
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

const TASTE_TEST_LOADING = {
  title: '결과 카드를 그리고 있어요',
  wait: '성향 그림을 붙이는 중…',
  slow: '꼬리표를 하나씩 다는 중이에요. 조금만 기다려 주세요.',
};

/**
 * 결과 공유 — 이미지(스토리 1080×1920)와 링크(HJ 12/4 B안, 전엔 링크만).
 * 이미지는 내 답(?a=)으로 꼬리표까지 그리고, 링크는 ?a= 를 빼고 /taste-test/{타입} 만 보낸다(받는 사람에게 내 답이 안 보이게).
 */
const ShareResultButton = ({
  slug,
  name,
  className,
}: {
  slug: string;
  name: string;
  className?: string;
}) => {
  const answerParam = useSearchParams().get('a') ?? '';
  return (
    <ShareSheetButton
      location='taste_test'
      path={`/taste-test/${slug}`}
      imagePath={`/taste-test/${slug}/story-image${answerParam ? `?a=${encodeURIComponent(answerParam)}` : ''}`}
      fileName={`page0127-taste-test-${slug}.png`}
      title={`나는 ‘${name}’래. 너는? | page0127.`}
      sheetTitle='결과 공유하기'
      triggerLabel='결과 공유하기'
      triggerVariant='default'
      triggerClassName={className}
      prominent
      loadingMessages={TASTE_TEST_LOADING}
      description='이미지는 스토리·게시물에, 링크는 친구에게 “너는?” 하고 보내기 좋아요.'
    />
  );
};

/**
 * 이름·꼬리표 바로 아래 버튼 줄 (2026-12-04 리뷰 → HJ A안).
 * 폰에서 맨 아래 버튼까지 2,000px 넘게 내려가야 했다 — 첫 화면에서 바로 누를 수 있게 위에도 둔다.
 * - 내 결과: 결과 공유하기 · 다시 하기
 * - 친구가 연 결과(?a= 없음, 또는 주소창을 복사해 받은 링크): 나도 테스트 하기
 * 맨 아래 ResultActions 는 그대로 둔다(끝까지 읽은 사람용).
 */
export const ResultTopActions = ({
  slug,
  name,
}: {
  slug: string;
  name: string;
}) => {
  const viewer = useResultViewer(slug);

  if (viewer === 'pending')
    return <div aria-hidden className='mt-4 h-10 max-sm:h-11' />;
  if (viewer !== 'own') {
    return (
      <div className='mt-4 grid gap-1.5'>
        <MeTooButton
          entry={viewer === 'friend' ? 'taste_copy_top' : 'taste_share_top'}
        />
      </div>
    );
  }

  return (
    <div className='mt-4 flex gap-2'>
      <ShareResultButton slug={slug} name={name} className='flex-1' />
      <Button
        asChild
        variant='ghost'
        className='h-10 shrink-0 gap-1.5 max-sm:h-11'
      >
        <Link href='/taste-test'>
          <RotateCcw aria-hidden className='size-4' />
          다시 하기
        </Link>
      </Button>
    </div>
  );
};

type ResultActionsProps = {
  slug: string;
  name: string;
  /** 로그인했는지 — 서버가 알려 준다. 회원에겐 가입 대신 책 기록으로 보낸다(2026-12-04 리뷰) */
  isLoggedIn?: boolean;
};

/**
 * 결과 아래 버튼 — 내가 푼 결과면 "내 책장 만들기"(→ 가입, 돌아와 결과 저장)·공유·다시 하기,
 * 공유 링크로 온 사람이면 "나도 테스트 하기"가 먼저다.
 */
export const ResultActions = ({
  slug,
  name,
  isLoggedIn = false,
}: ResultActionsProps) => {
  const viewer = useResultViewer(slug);
  const params = useSearchParams();
  const answerParam = params.get('a') ?? '';

  if (viewer === 'pending') return null;
  if (viewer !== 'own') {
    return (
      <div className='mt-8 grid gap-2.5'>
        <MeTooButton
          entry={viewer === 'friend' ? 'taste_copy' : 'taste_share'}
        />
      </div>
    );
  }

  return (
    <div className='mt-8 grid gap-2.5'>
      <ClaimTasteTestResult slug={slug} />
      {isLoggedIn && !params.has(CLAIM_PARAM) && (
        <Button asChild size='lg' className='w-full'>
          <Link href='/library/room?source=test' prefetch={false}>
            서재에서 성향 미리보기
          </Link>
        </Button>
      )}
      <p className='break-keep text-center text-sm text-text-body'>
        테스트는 맛보기예요. 읽은 책을 꽂으면 내 책장이 진짜 성향을 말해 줘요.
      </p>
      {/* 버튼 문구는 상태에 맞게(2026-12-04 리뷰): 비회원은 가입하고 결과 저장, 회원은 결과가 이미 저장되니 책 기록으로 */}
      <Button asChild size='lg' variant='outline' className='w-full gap-2'>
        {isLoggedIn ? (
          <Link
            href='/books/add'
            onClick={() =>
              trackEvent('cta_click', {
                location: 'taste_test_join',
                label: '읽은 책 기록하기',
                type: slug,
              })
            }
          >
            내 서재에 읽은 책 기록하기
            <ArrowRight aria-hidden className='size-4' />
          </Link>
        ) : (
          <Link
            // 가입 → 온보딩 → 이 결과로 돌아와 기록에 담기(HJ 12/4 B안, 전엔 홈 3권 고르기로 보냈다)
            href={toTasteJoinPath(slug, answerParam)}
            onClick={() =>
              trackEvent('cta_click', {
                location: 'taste_test_join',
                label: '결과 저장하고 내 서재 시작하기',
                type: slug,
              })
            }
          >
            결과 저장하고 내 서재 시작하기
            <ArrowRight aria-hidden className='size-4' />
          </Link>
        )}
      </Button>
      <ShareResultButton slug={slug} name={name} className='w-full' />
      <Button asChild variant='ghost' size='lg' className='w-full gap-2'>
        <Link href='/taste-test'>
          <RotateCcw aria-hidden className='size-4' />
          다시 하기
        </Link>
      </Button>
    </div>
  );
};
