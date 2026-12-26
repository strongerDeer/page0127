import Image from 'next/image';

import { buildShareMetadata } from '@/shared/lib/seo/shareMetadata';

import { PERSONALITY_TEASER_IMAGE } from '@/entities/taste-analysis/model/personalityImages';

import {
  MyTasteTestHistory,
  sanitizeEntry,
  TasteTestQuiz,
} from '@/features/taste-test';
import {
  getMyTasteTestResults,
  getTasteTestCovers,
} from '@/features/taste-test/server';

import { StandaloneShell } from '@/widgets/StandaloneShell';

import type { Metadata } from 'next';

/**
 * /taste-test — 독서 성향 테스트 (2026-12-03 HJ "이 PR에서 테스트까지")
 *
 * 남의 서재 '나는?' 버튼이 여기로 온다(예전엔 홈 3권 고르기). 가입 없이 1분 안에
 * "나는 어떤 책장일까?"에 답을 주고, 결과에서 "결과 저장하고 내 서재 시작하기"로 가입에 잇는다.
 *
 * 주소가 /test 가 아닌 이유: 최상위 영문 단어는 누군가의 아이디(/test 서재)와 겹친다.
 * 하이픈은 아이디에 못 쓰는 글자라 예약어·DB 마이그레이션 없이 겹치지 않는다(username.ts).
 *
 * 오늘의 문장·필사처럼 "이것만 해도 되는" 화면이라 StandaloneShell(전용 머리글)을 쓴다.
 */
const TITLE = '독서 성향 테스트 · 나는 어떤 책장일까? | page0127.';
const DESCRIPTION =
  '끌리는 책 고르기 3문항, 독서 습관 6문항, 꼬리표 3문항. 1분이면 16가지 독서 성향 중 내 책장 타입과 별점·두께·시대 꼬리표가 나와요. 로그인 없이 바로 할 수 있어요.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/taste-test' },
  ...buildShareMetadata({
    path: '/taste-test',
    title: TITLE,
    description: DESCRIPTION,
  }),
};

type TasteTestPageProps = {
  /** from — 들어온 문(library_taste = 남의 서재 '나는?', taste_share = 공유받은 결과) */
  searchParams: Promise<{ from?: string | string[] }>;
};

const TasteTestPage = async ({ searchParams }: TasteTestPageProps) => {
  const { from } = await searchParams;
  const entry = sanitizeEntry(typeof from === 'string' ? from : null);
  // 로그인 사용자면 지난 결과(최신 5개) — 비로그인은 빈 목록이라 아무것도 안 그린다
  const [covers, history] = await Promise.all([
    getTasteTestCovers(),
    getMyTasteTestResults(),
  ]);

  return (
    <StandaloneShell
      title='독서 성향 테스트'
      titleHref='/taste-test'
      loginHref='/login?next=/taste-test'
      bodyClassName='bg-accent dark:bg-background'
    >
      {/* 바깥은 page-width(사이트 공통 여백), 안쪽은 읽기 좋은 좁은 칸 max-w-xl */}
      <main className='page-width max-sm:px-[min(6.25vw,24px)] pt-8 pb-16 sm:pt-12'>
        <div className='mx-auto w-full max-w-xl'>
          <header className='mb-6 flex items-start justify-between gap-[16px]'>
            <div>
              <p className='text-sm font-semibold text-primary'>12문항 · 1분</p>
              <h1 className='heading-1 mt-1 break-keep text-text-strong'>
                나는 어떤 책장일까?
              </h1>
              <p className='mt-2 break-keep text-[0.95rem] text-text-body'>
                끌리는 책과 읽는 습관을 고르면 16가지 독서 성향 중 하나가
                나와요.
              </p>
              <ul className='mt-3 flex flex-wrap gap-1.5 text-xs font-semibold text-text-body'>
                {[
                  '로그인 없이',
                  '로그인하면 기록 저장',
                  '16가지 성향 + 꼬리표 3개',
                ].map((chip) => (
                  <li key={chip} className='rounded-full bg-card px-2.5 py-1'>
                    {chip}
                  </li>
                ))}
              </ul>
            </div>
            <Image
              src={PERSONALITY_TEASER_IMAGE}
              alt=''
              aria-hidden
              width={96}
              height={96}
              unoptimized
              priority
              className='size-[min(24vw,80px)] shrink-0 object-contain sm:size-24'
            />
          </header>
          <MyTasteTestHistory records={history} />
          <TasteTestQuiz entry={entry} covers={covers} />
        </div>
      </main>
    </StandaloneShell>
  );
};

export default TasteTestPage;
