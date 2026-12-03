import { Suspense } from 'react';

import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { buildShareMetadata } from '@/shared/lib/seo/shareMetadata';

import {
  getTasteTestResult,
  slugOfTypeName,
  TASTE_TEST_SLUGS,
} from '@/entities/taste-test';

import {
  ResultActions,
  ResultChecks,
  ResultTagNotes,
  ResultTags,
} from '@/features/taste-test';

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
    description: result.desc,
    alternates: { canonical: `/taste-test/${result.slug}` },
    ...buildShareMetadata({
      path: `/taste-test/${result.slug}`,
      title: `나는 ‘${result.name}’래. 너는? | page0127.`,
      description: result.desc,
    }),
  };
};

/** 잘 맞는·서로 추천 책장 카드 — 그 타입 결과로 건너갈 수 있다 */
const PairCard = ({
  label,
  name,
  why,
}: {
  label: string;
  name: string;
  why: string;
}) => {
  const slug = slugOfTypeName(name);
  return (
    <div className='rounded-xl border border-line bg-card p-4'>
      <p className='text-xs text-text-subtle'>{label}</p>
      {slug ? (
        <Link
          href={`/taste-test/${slug}`}
          className='mt-1 block font-bold text-text-strong underline-offset-4 hover:underline'
        >
          {name}
        </Link>
      ) : (
        <p className='mt-1 font-bold text-text-strong'>{name}</p>
      )}
      <p className='mt-1 break-keep text-sm text-text-body'>{why}</p>
    </div>
  );
};

const TasteTestResultPage = async ({ params }: Props) => {
  const { type } = await params;
  const result = getTasteTestResult(type);
  if (!result) notFound();

  return (
    <StandaloneShell
      title='독서 성향 테스트'
      loginHref={`/login?next=/taste-test/${result.slug}`}
      bodyClassName='bg-accent'
    >
      <main className='mx-auto w-full max-w-xl px-4 pt-8 pb-16 sm:pt-12'>
        <article className='rounded-3xl border border-line-soft bg-card p-5 shadow-sm sm:p-7'>
          <p className='text-xs font-semibold text-primary'>나의 독서 성향</p>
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
          </Suspense>

          <p className='mt-5 break-keep text-[1rem] leading-relaxed text-text-body'>
            {result.desc}
          </p>

          <section className='mt-8'>
            <h2 className='text-base font-bold text-text-strong'>
              몇 개나 맞나요? 맞는 걸 눌러 보세요
            </h2>
            <ResultChecks checks={result.checks} />
          </section>

          <section className='mt-6'>
            <h2 className='text-base font-bold text-text-strong'>
              이 타입의 책장 풍경
            </h2>
            <p className='mt-3 rounded-xl bg-accent px-4 py-3.5 break-keep text-[0.95rem] text-text-body'>
              {result.scene}
            </p>
          </section>

          <Suspense>
            <ResultTagNotes slug={result.slug} />
          </Suspense>

          <section className='mt-8'>
            <h2 className='text-base font-bold text-text-strong'>책장 궁합</h2>
            <div className='mt-3 grid gap-2.5'>
              <PairCard label='잘 맞는 책장' {...result.match} />
              <PairCard label='서로 추천해 주면 좋은 책장' {...result.swap} />
            </div>
          </section>

          <Suspense>
            <ResultActions slug={result.slug} name={result.name} />
          </Suspense>
        </article>
      </main>
    </StandaloneShell>
  );
};

export default TasteTestResultPage;
