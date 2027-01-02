import Image from 'next/image';
import Link from 'next/link';

import { Button, cn } from '@repo/ui';
import { PageContainer, PageHeader } from '@repo/ui';
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { toKstDateKey } from '@/shared/lib/date';

import {
  emphasizeBookTitles,
  toDescriptionParagraphs,
} from '@/entities/taste-analysis/model/descriptionParagraphs';
import { getPersonalityImage } from '@/entities/taste-analysis/model/personalityImages';
import {
  getPersonalityColor,
  getPersonalityFamilyName,
} from '@/entities/taste-analysis/model/personalityTypes';
import { getTasteTestResult, slugOfTypeName } from '@/entities/taste-test';

import { ShareSheetButton } from '@/features/share';
// 성향 테스트 결과와 같은 "책 한 쪽" 조각 — 바렐(index) 대신 직접 가져와 테스트의 서버 액션을 끌고 오지 않는다
import { ChapterTitle } from '@/features/taste-test/ui/ChapterTitle';
import { DescText } from '@/features/taste-test/ui/DescText';
import { PairCard } from '@/features/taste-test/ui/PairCard';
import { ResultChecks } from '@/features/taste-test/ui/ResultChecks';

import { RecommendationGroups } from './RecommendationGroups';
import { TasteEvidenceList } from './TasteEvidenceList';
import { TasteHistoryTrail } from './TasteHistoryTrail';

import type { TasteAnalysisWithRecommendations } from '@/entities/taste-analysis/types';
import type { ComponentProps } from 'react';

import bookStyles from '@/features/taste-test/ui/TasteBook.module.css';

/** 공유 이미지를 그리는 동안 — 근거 책 표지를 받아 그려서 1~2초 걸린다 */
const TASTE_LOADING = {
  title: '취향 분석 이미지를 그리고 있어요',
  wait: '성향과 근거 책을 옮겨 적는 중…',
  slow: '책 표지를 하나씩 붙이는 중이에요. 조금만 기다려 주세요.',
};

type TasteAnalysisResultProps = {
  embedded?: boolean;
  exclusions?: ComponentProps<typeof RecommendationGroups>['exclusions'];
  onExclude?: ComponentProps<typeof RecommendationGroups>['onExclude'];
  recommendationsFailed?: boolean;
  actions?: Record<string, React.ReactNode>;
  chemistry?: React.ReactNode;
  analysis: TasteAnalysisWithRecommendations;
  username: string;
  /** 내 분석 이력(최신순) — 2회부터 분석 기록, 성향이 두 가지 이상이면 '취향의 변화'도 보여 준다 */
  history?: ComponentProps<typeof TasteHistoryTrail>['history'];
  roomPreviewHref?: string;
  /**
   * 방문자에게 보여 주는 읽기 전용 모드 — 공식 서재(/page0127/taste)만 쓴다(2026-12-05 HJ A안).
   * 주인의 이름을 받아 "내" 대신 쓰고, 공유·지난 분석(본인 상세로 가는 링크)은 뺀다.
   */
  visitorOf?: {
    displayName: string;
    /** 맨 아래 "나도 분석받기" 주소 — 로그인했으면 내 서재, 아니면 로그인 화면 */
    ctaHref: string;
  };
};

/**
 * 독서 취향 분석 결과 — 성향 테스트 결과와 같은 "책 한 쪽" 모양(2026-12-04 HJ B안).
 *
 * 테스트는 12문항으로 고른 타입의 **공통 글**만 보여 준다. 진짜 분석은 그 글(체크·풍경·궁합)을 그대로
 * 담고, 그 위에 **내 책장에서 찾은 것**(AI 설명·근거 책·책장의 결)을 얹는다 → 테스트보다 자세하다.
 *
 * 읽는 순서 = 무엇인가(그림·이름) → 왜(설명·근거 책) → 내 책장의 결 → 이 타입이라면 → 다음 책 → 지난 분석.
 * 예전엔 같은 모양 카드 다섯 장이라 어디가 핵심인지 안 보였고, 근거 책이 지난 분석 목록에 밀려 있었다.
 *
 * 카피·아이콘 원칙 (00_docs/07 §5): 이모지 헤딩을 쓰지 않는다. "당신"을 쓰지 않는다.
 */
export const TasteAnalysisResult = ({
  analysis,
  username,
  history = [],
  embedded,
  exclusions,
  onExclude,
  recommendationsFailed,
  actions,
  chemistry,
  roomPreviewHref,
  visitorOf,
}: TasteAnalysisResultProps) => {
  const {
    personality_type,
    personality_description,
    preference_profile,
    recommendations,
  } = analysis;
  // 근거 없는 옛 분석(2026-10-25 이전)은 빈 배열 — 근거 영역이 통째로 빠진다
  const evidence = preference_profile.evidence ?? [];
  const image = getPersonalityImage(personality_type);
  // 16타입 이름일 때만 테스트 결과 글이 있다(계열 이름뿐인 옛 분석·카탈로그 밖 이름은 null)
  const slug = slugOfTypeName(personality_type);
  const typeCopy = slug ? getTasteTestResult(slug) : null;
  const paragraphs = toDescriptionParagraphs(
    emphasizeBookTitles(personality_description)
  );
  const hasRecommendations =
    recommendations.match.length +
      recommendations.expand.length +
      recommendations.challenge.length >
    0;

  if (!visitorOf) {
    const content = (
      <article className='mx-auto max-w-5xl'>
        <header className='rounded-2xl bg-accent p-5 sm:p-7'>
          <div className='mb-4 flex items-center justify-between gap-2 text-sm text-text-body'>
            <time dateTime={analysis.created_at}>
              {toKstDateKey(new Date(analysis.created_at)).replaceAll(
                '-',
                '. '
              )}{' '}
              분석
            </time>
            <ShareSheetButton
              location='taste'
              path={'/' + username}
              imagePath={
                '/dashboard/taste-analysis/' + analysis.id + '/story-image'
              }
              fileName={'page0127-taste-' + username + '.png'}
              title={personality_type + ' · AI 독서 성향'}
              sheetTitle='취향 분석 이미지 저장'
              triggerLabel='이미지 저장'
              triggerVariant='outline'
              downloadOnly
              loadingMessages={TASTE_LOADING}
              description='이미지에는 공개한 책만 담겨요.'
            />
          </div>
          <div className='flex items-center gap-4'>
            {image && (
              <Image
                src={image}
                alt=''
                width={112}
                height={112}
                unoptimized
                className='size-16 shrink-0 object-contain md:size-24'
              />
            )}
            <div>
              <h2 className='text-xl font-extrabold break-keep text-text-strong sm:text-2xl'>
                {personality_type}
              </h2>
              {preference_profile.headline && (
                <p className='mt-1 text-sm font-medium break-keep text-text-body sm:text-base'>
                  {preference_profile.headline}
                </p>
              )}
              <div className='mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-primary'>
                {preference_profile.liked.topics.slice(0, 3).map((t) => (
                  <span key={t}>#{t}</span>
                ))}
              </div>
            </div>
          </div>
        </header>
        <div className='space-y-4 py-6 leading-[1.9] break-keep text-text-body'>
          {paragraphs.map((paragraph, i) => (
            <p key={i}>
              <DescText desc={paragraph} />
            </p>
          ))}
          {preference_profile.recent_shift && (
            <p>{preference_profile.recent_shift}</p>
          )}
        </div>
        <div className='divide-y divide-line-soft border-y border-line-soft'>
          {!!evidence.length && (
            <Fold title='어떤 책에서 드러났을까?'>
              <TasteEvidenceList evidence={evidence} />
            </Fold>
          )}
          <Fold title='내가 좋아하는 주제와 문체'>
            <ShelfGrain
              profile={preference_profile}
              evidence={evidence}
              title='내 책장의 결'
            />
          </Fold>
          {(hasRecommendations ||
            !!exclusions?.length ||
            recommendationsFailed) && (
            <Fold
              title={
                recommendationsFailed
                  ? '다음에 읽을 책'
                  : '다음에 읽을 책 ' +
                    (recommendations.match.length +
                      recommendations.expand.length +
                      recommendations.challenge.length) +
                    '권'
              }
            >
              {recommendationsFailed ? (
                <p role='alert'>
                  추천 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.
                </p>
              ) : (
                <RecommendationGroups
                  {...recommendations}
                  actions={actions}
                  exclusions={exclusions}
                  onExclude={onExclude}
                />
              )}
            </Fold>
          )}
          {typeCopy && (
            <Fold title='내 독서 성향 더 알아보기'>
              <ResultChecks checks={typeCopy.checks} />
              <blockquote className='my-4'>{typeCopy.scene}</blockquote>
              <div className='grid gap-3'>
                <PairCard label='잘 맞는 책장' {...typeCopy.match} />
                <PairCard label='서로 넓혀 주는 책장' {...typeCopy.swap} />
              </div>
              {roomPreviewHref && (
                <Link className='text-primary' href={roomPreviewHref}>
                  서재에서 성향 미리보기
                </Link>
              )}
            </Fold>
          )}
          {chemistry && <Fold title='독서 궁합'>{chemistry}</Fold>}
          {history.length > 1 && (
            <Fold title={'지난 분석 · ' + history.length + '회'}>
              <TasteHistoryTrail history={history} currentId={analysis.id} />
            </Fold>
          )}
        </div>
      </article>
    );
    return embedded ? (
      content
    ) : (
      <PageContainer>
        <PageHeader
          title='독서 취향 분석'
          above={
            <Link href={'/' + username + '?section=taste#library-tabs'}>
              서재로
            </Link>
          }
        />
        {content}
      </PageContainer>
    );
  }
  return (
    <PageContainer>
      <PageHeader
        className='mb-6'
        above={
          <Button asChild variant='outline' size='sm'>
            <Link href={`/${username}`}>
              <ArrowLeft className='h-4 w-4' />
              {visitorOf.displayName}님의 서재로
            </Link>
          </Button>
        }
        title='독서 취향 분석'
        description={`${new Date(analysis.created_at).toLocaleDateString(
          'ko-KR'
        )} 분석 · 완독한 책 ${analysis.analyzed_books_count}권을 읽었어요`}
      />

      <article
        className={cn(
          'mx-auto max-w-2xl rounded-3xl border border-line-soft bg-card p-5 pl-6 shadow-sm sm:p-8 sm:pl-10',
          bookStyles.page
        )}
      >
        {/* 1. 무엇인가 — 그림·계열·이름 */}
        <p className='text-xs font-semibold tracking-[0.08em] text-primary'>
          이 책장으로 본 독서 성향
        </p>
        {image && (
          <Image
            src={image}
            alt=''
            aria-hidden
            width={176}
            height={176}
            unoptimized
            priority
            className='mx-auto mt-3 size-28 object-contain drop-shadow-[0_10px_18px_rgba(20,41,78,0.16)] max-[359px]:size-16 sm:size-44'
          />
        )}
        <PersonalityFamilyLine typeName={personality_type} />
        <h2 className='heading-1 mt-1 break-keep text-text-strong'>
          {personality_type}
        </h2>
        {/* 한 줄 요약 — AI 가 이 책장에서만 나올 결을 한 줄로(2026-12-04~). 옛 분석은 없어서 빠진다 */}
        {preference_profile.headline && (
          <p
            className={cn(
              'mt-3 text-lg leading-snug font-semibold break-keep text-text-strong',
              bookStyles.quote
            )}
          >
            {preference_profile.headline}
          </p>
        )}
        {/* "가장 가까운 타입" — 16개 중 하나로 단정하는 게 아니라 지금 기록의 대표라는 뜻(2026-11-29) */}
        <p className='mt-2 text-sm text-text-subtle'>
          지금 기록과 가장 가까운 타입이에요
        </p>

        {/* 2. 왜 — AI 설명(문단 나눔·강조) */}
        <div className='mt-6 space-y-4 text-[1.0625rem] leading-[1.9] break-keep text-text-body'>
          {paragraphs.map((paragraph, i) => (
            <p key={i}>
              <DescText desc={paragraph} />
            </p>
          ))}
        </div>

        {evidence.length > 0 && (
          <section className='mt-9'>
            <TasteEvidenceList evidence={evidence} />
          </section>
        )}

        {/* 3. 내 책장의 결 — 좋아하는 것·덜 끌리는 것·패턴 */}
        <ShelfGrain
          profile={preference_profile}
          evidence={evidence}
          title='이 책장의 결'
        />

        {/* 요즘 달라진 점 — 요즘 책과 오래 남은 책을 견준 한 문단. 비교할 예전 책이 없으면 null 이라 빠진다 */}
        {preference_profile.recent_shift && (
          <section className='mt-9'>
            <ChapterTitle>요즘 달라진 점</ChapterTitle>
            <p className='mt-3 text-[0.98rem] leading-[1.85] break-keep text-text-body'>
              {preference_profile.recent_shift}
            </p>
          </section>
        )}

        {/* 4. 이 타입이라면 — 성향 테스트와 같은 글(results.ts 단일 출처) */}
        {typeCopy && (
          <>
            <section className='mt-10'>
              <ChapterTitle>이 타입이라면, 몇 개나 맞나요?</ChapterTitle>
              <ResultChecks checks={typeCopy.checks} />
            </section>
            <section className='mt-7'>
              <ChapterTitle>이 타입의 책장 풍경</ChapterTitle>
              <blockquote
                className={cn(
                  'mt-3 text-[0.98rem] leading-[1.85] break-keep text-text-body',
                  bookStyles.quote
                )}
              >
                {typeCopy.scene}
              </blockquote>
            </section>
            <section className='mt-9'>
              <ChapterTitle>책장 궁합</ChapterTitle>
              <div className='mt-3 grid gap-2.5'>
                <PairCard label='잘 맞는 책장' {...typeCopy.match} />
                <PairCard
                  label='서로 추천해 주면 좋은 책장'
                  {...typeCopy.swap}
                />
              </div>
            </section>
          </>
        )}

        {/* 5. 공식 서재는 유형별 추천만 보여 주고 소유자의 제외 내역은 넘기지 않는다. */}
        {hasRecommendations && (
          <section className='mt-10'>
            <ChapterTitle>다음에 읽을 책</ChapterTitle>
            <RecommendationGroups {...recommendations} />
          </section>
        )}

        {/* 방문자에게 다음 행동 — 이 페이지를 다 읽은 사람에게 "내 책장은?"(HJ 12/5) */}
        {visitorOf && (
          <section className='mt-10 rounded-2xl bg-sunken px-5 py-6 text-center'>
            <p className='text-base font-bold break-keep text-text-strong'>
              내 책장은 어떤 성향일까?
            </p>
            <p className='mt-1.5 text-sm break-keep text-text-body'>
              완독한 책에 별점을 남기면 AI가 내 책장을 읽고 이렇게 정리해 줘요
            </p>
            <Button asChild className='mt-4'>
              <CtaLink href={visitorOf.ctaHref} location='official_taste_cta'>
                나도 분석받기
                <ArrowRight aria-hidden className='h-4 w-4' />
              </CtaLink>
            </Button>
          </section>
        )}

        <p
          className={cn(
            'mt-10 flex justify-between pt-3 text-[11px] text-text-subtle',
            bookStyles.folio
          )}
        >
          <span>page0127.</span>
          <span>AI 독서 취향 분석</span>
        </p>
      </article>
    </PageContainer>
  );
};

type Profile = TasteAnalysisWithRecommendations['preference_profile'];

/**
 * 내 책장의 결 — 좋아하는 주제(근거 책 수 막대)·문체·책의 모양·덜 끌리는 것.
 *
 * 주제마다 근거 책 수를 막대로 그린다: "자기계발" 같은 낱말만 있으면 운세처럼 읽히는데,
 * "근거 책 3권"이 붙으면 위의 근거 목록과 이어진다. 근거 수가 없는 주제(옛 분석·근거 밖 주제)는 칩으로.
 * 근거가 없는 칸(null·빈 배열)은 줄째로 숨기고, 전부 없으면 영역째 그리지 않는다.
 */
const ShelfGrain = ({
  profile,
  evidence,
  title,
}: {
  profile: Profile;
  evidence: NonNullable<Profile['evidence']>;
  title: string;
}) => {
  const counts = evidence
    .flatMap((item) => item.topics)
    .reduce<Record<string, number>>(
      (acc, topic) => ({ ...acc, [topic]: (acc[topic] ?? 0) + 1 }),
      {}
    );
  const counted = profile.liked.topics
    .filter((topic) => counts[topic])
    .sort((x, y) => counts[y] - counts[x]);
  const uncounted = profile.liked.topics.filter((topic) => !counts[topic]);
  const max = Math.max(1, ...counted.map((topic) => counts[topic]));

  const { page_count_preference, author_type, publication_period } =
    profile.patterns;
  const shape = [
    ...profile.liked.structures,
    page_count_preference && `${page_count_preference}쪽`,
    author_type && `저자: ${author_type}`,
    publication_period && `출간: ${publication_period}`,
  ].filter((item): item is string => Boolean(item));
  const disliked = [...profile.disliked.topics, ...profile.disliked.styles];

  if (
    profile.liked.topics.length === 0 &&
    profile.liked.styles.length === 0 &&
    shape.length === 0 &&
    disliked.length === 0
  ) {
    return null;
  }

  return (
    <section className='mt-9'>
      <ChapterTitle>{title}</ChapterTitle>
      <div className='mt-4 space-y-5'>
        {counted.length > 0 && (
          <div>
            <p className='text-sm text-text-subtle'>자주 고른 주제</p>
            <ul className='mt-2 space-y-2.5'>
              {counted.map((topic) => (
                <li key={topic}>
                  <div className='flex items-baseline justify-between gap-3 text-[0.95rem]'>
                    <span className='font-medium break-keep text-text-strong'>
                      {topic}
                    </span>
                    <span className='shrink-0 text-xs text-text-subtle'>
                      근거 책 {counts[topic]}권
                    </span>
                  </div>
                  <div className='mt-1 h-1.5 rounded-full bg-sunken'>
                    <div
                      className='h-full rounded-full bg-primary'
                      style={{ width: `${(counts[topic] / max) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        <ChipRow
          label={counted.length > 0 ? '그 밖에 좋아하는 주제' : '좋아하는 주제'}
          items={uncounted}
        />
        <ChipRow label='끌리는 문체' items={profile.liked.styles} />
        <ChipRow label='책의 모양' items={shape} />
        {/* "피하는 것"은 단정적이라 표현을 눅였다. 낮은 별점 책이 모자라면 AI 가 빈 배열을 준다 */}
        <ChipRow label='덜 끌리는 것' items={disliked} muted />
      </div>
    </section>
  );
};

const ChipRow = ({
  label,
  items,
  muted,
}: {
  label: string;
  items: string[];
  muted?: boolean;
}) => {
  if (items.length === 0) return null;
  return (
    <div>
      <p className='text-sm text-text-subtle'>{label}</p>
      <ul className='mt-1.5 flex flex-wrap gap-1.5'>
        {items.map((item) => (
          <li
            key={item}
            className={cn(
              'rounded-full border px-3 py-1 text-sm break-keep',
              muted
                ? 'border-line-soft text-text-subtle'
                : 'border-line bg-card text-text-body'
            )}
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
};

/**
 * 이름 위 계열 줄 — 세분화 이전 분석(personality_type 이 곧 계열 이름)과
 * 카탈로그 밖 이름(AI 드리프트)에는 그리지 않는다.
 */
const PersonalityFamilyLine = ({ typeName }: { typeName: string }) => {
  const family = getPersonalityFamilyName(typeName);
  if (!family || family === typeName) return null;
  return (
    <p className='mt-4 flex items-center gap-1.5 text-sm font-semibold text-text-subtle'>
      <span
        aria-hidden='true'
        className='size-2 rounded-full'
        style={{ backgroundColor: getPersonalityColor(typeName) }}
      />
      {family}
    </p>
  );
};

const Fold = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => {
  return (
    <details className='group/fold'>
      <summary className='flex cursor-pointer list-none items-center justify-between py-5 text-sm font-bold text-text-strong sm:text-base [&::-webkit-details-marker]:hidden'>
        {title}
        <ChevronDown
          aria-hidden
          className='size-5 group-open/fold:rotate-180'
        />
      </summary>
      <div className='mb-5 border-l-2 border-line pl-4 [&>section:first-child]:mt-0'>
        {children}
      </div>
    </details>
  );
};
