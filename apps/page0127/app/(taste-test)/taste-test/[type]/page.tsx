import { notFound } from 'next/navigation';

import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { buildShareMetadata } from '@/shared/lib/seo/shareMetadata';

import {
  getTasteTestResult,
  TASTE_TEST_SLUGS,
  toPlainDesc,
} from '@/entities/taste-test';

import { TasteResultView } from '@/features/taste-test';
import { getTasteTestCovers } from '@/features/taste-test/server';

import { StandaloneShell } from '@/widgets/StandaloneShell';

import type { Metadata } from 'next';

/**
 * /taste-test/{타입} — 독서 성향 테스트 결과 (16장)
 *
 * 서버가 그리는 것: 타입 그림·이름·설명·체크 5개·책장 풍경·궁합 — 누가 열어도 같은 글이라
 * 검색·링크 미리보기에 그대로 실린다.
 * 브라우저가 그리는 것: 꼬리표·고른 책·버튼 — 주소의 ?a=(방금 푼 답)가 있을 때만 "내 결과"다.
 * 공유 링크엔 ?a= 가 없어서 받은 사람은 같은 글 + "나도 테스트 하기"를 본다.
 */
export const dynamicParams = false;

export const generateStaticParams = () =>
  TASTE_TEST_SLUGS.map((type) => ({ type }));

type Props = { params: Promise<{ type: string }> };

export const generateMetadata = async ({
  params,
}: Props): Promise<Metadata> => {
  const { type } = await params;
  const result = getTasteTestResult(type);
  if (!result) return {};
  const title = `${result.name} · 독서 성향 테스트 | page0127.`;
  return {
    title,
    description: toPlainDesc(result.desc),
    alternates: { canonical: `/taste-test/${result.slug}` },
    ...buildShareMetadata({
      path: `/taste-test/${result.slug}`,
      title: `나는 ‘${result.name}’래. 너는? | page0127.`,
      description: toPlainDesc(result.desc),
    }),
  };
};

const TasteTestResultPage = async ({ params }: Props) => {
  const { type } = await params;
  const result = getTasteTestResult(type);
  if (!result) notFound();
  // 머리글(StandaloneShell)도 같은 값을 읽는다 — 요청마다 한 번만 부르게 getCurrentUser 가 캐시한다
  const [covers, user] = await Promise.all([
    getTasteTestCovers(),
    getCurrentUser(),
  ]);

  return (
    <StandaloneShell
      title='독서 성향 테스트'
      titleHref='/taste-test'
      loginHref={`/login?next=/taste-test/${result.slug}`}
      bodyClassName='bg-accent dark:bg-background'
    >
      {/* 바깥은 page-width(사이트 공통 여백), 안쪽은 읽기 좋은 좁은 칸 max-w-xl */}
      <main className='page-width pt-8 pb-16 sm:pt-12'>
        <div className='mx-auto w-full max-w-xl'>
          <TasteResultView
            result={result}
            covers={covers}
            isLoggedIn={Boolean(user)}
          />
        </div>
      </main>
    </StandaloneShell>
  );
};

export default TasteTestResultPage;
