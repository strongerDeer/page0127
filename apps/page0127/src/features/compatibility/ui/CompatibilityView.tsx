'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Button } from '@repo/ui';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Card,
  CardContent,
} from '@repo/ui';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  BookCover,
  cn,
  PageContainer,
  PageHeader,
} from '@repo/ui';
import { Bell, BookCopy, Check, Heart, Loader2, Sprout } from 'lucide-react';
import { toast } from 'sonner';

import { apiClient } from '@/shared/api/client';
import { toastApiError } from '@/shared/api/demoReadOnly';
import { postAnalysisStream } from '@/shared/api/postAnalysisStream';
import {
  MONTHLY_LIMIT,
  USAGE_LIMIT_EXCEEDED_MESSAGE,
} from '@/shared/lib/aiUsageMessages';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { getScoreTone, SCORE_TONE_COLORS } from '@/shared/lib/scoreTone';

import { toCoverSource } from '@/entities/book';
import { normalizeCompatibilityWording } from '@/entities/compatibility/lib/normalizeCompatibilityWording';
import { replaceUserLabels } from '@/entities/compatibility/lib/replaceUserLabels';
import { COMPATIBILITY_MIN_BOOKS as MIN_BOOKS } from '@/entities/compatibility/model/analysisGate';
import {
  getCompatibilityMatchType,
  getCompatibilityTypeByScore,
} from '@/entities/compatibility/model/compatibilityTypes';
import { toShareViewState } from '@/entities/compatibility/model/share';
import { nameInitials } from '@/entities/profile/model/displayName';

import { ShareSheetButton } from '@/features/share';
// 취향 분석 결과와 같은 "책 한 쪽" 조각 — 바렐(index) 대신 직접 가져와 테스트의 서버 액션을 끌고 오지 않는다
import { ChapterTitle } from '@/features/taste-test/ui/ChapterTitle';

import { ChemistryLoading } from './ChemistryLoading';

import type {
  CompatibilityAnalysis,
  MutualRecommendation,
} from '@/entities/compatibility/types';

import bookStyles from '@/features/taste-test/ui/TasteBook.module.css';

type CompatibilityViewProps = {
  targetUserId: string;
  targetName: string;
  username: string;
  /** 캐싱된 분석 결과 (없으면 인트로 화면) */
  analysis: CompatibilityAnalysis | null;
  /** 내가 받은 추천 (상대방 책장에서) */
  recommendationsForMe: MutualRecommendation[];
  /** 상대가 받은 추천 (내 책장에서) */
  recommendationsForTarget: MutualRecommendation[];
  /** 내 완독(별점 포함) 권수 */
  myBooksCount: number;
  /** 상대의 공개 완독(별점 포함) 권수 */
  targetBooksCount: number;
  /** 정렬된 쌍에서 내가 user1인지 (reading_patterns 매핑용) */
  isCurrentUserFirst: boolean;
  /** 이번 달 궁합분석 남은 횟수 (0~3) */
  compatibilityRemaining: number;
  /** 마지막 분석 뒤 두 책장이 달라졌는지 — false 면 다시 분석하기를 숨긴다 */
  shelfChanged: boolean;
  /** 결 정보가 없는 옛 분석 — 다시 분석하면 16타입·그림이 생긴다 */
  legacyType?: boolean;
  /** 결과 맨 위 프로필 이미지 — 나와 상대(사진이 없으면 이니셜) */
  myName: string;
  myPhotoUrl: string | null;
  targetPhotoUrl: string | null;
};

/**
 * 독서 궁합 화면 (Client Component)
 *
 * 학습 포인트:
 * - 결과 유무에 따라 인트로/결과 화면 분기
 * - 분석 실행 후 router.refresh()로 Server Component 데이터를 다시 받아온다
 *   (클라이언트 상태로 결과를 들고 있지 않아도 됨)
 */
export const CompatibilityView = ({
  targetUserId,
  targetName,
  username,
  analysis,
  recommendationsForMe,
  recommendationsForTarget,
  myBooksCount,
  targetBooksCount,
  isCurrentUserFirst,
  compatibilityRemaining,
  shelfChanged,
  legacyType = false,
  myName,
  myPhotoUrl,
  targetPhotoUrl,
}: CompatibilityViewProps) => {
  const router = useRouter();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  // 서버 스트림이 알려 주는 전체 진행률(0~1) — 로딩 책장이 이만큼 찬다
  const [progress, setProgress] = useState(0);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const hasEnoughBooks =
    myBooksCount >= MIN_BOOKS && targetBooksCount >= MIN_BOOKS;
  const canAnalyze = hasEnoughBooks && compatibilityRemaining > 0;

  // 긴 결과 화면이 짧은 로딩 카드로 바뀌면 브라우저가 스크롤을 맨 아래로 밀고,
  // 결과가 다시 길어져도 그 자리에 남는다(12/5 HJ) — 시작할 때와 새 결과가 올 때 맨 위로 보낸다
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'instant' });
  const lastAnalysisId = useRef(analysis?.id);
  useEffect(() => {
    if (analysis?.id === lastAnalysisId.current) return;
    lastAnalysisId.current = analysis?.id;
    scrollToTop();
  }, [analysis?.id]);

  const runAnalysis = async (force: boolean) => {
    scrollToTop();
    setIsAnalyzing(true);
    setProgress(0);
    try {
      await postAnalysisStream(
        '/compatibility/analyze',
        { targetUserId, force },
        ({ progress: next }) => setProgress(next)
      );
      toast.success('독서 궁합 결과가 나왔어요!');
      trackEvent('chemistry_run', { rerun: force });
      router.refresh();
    } catch (error) {
      toastApiError(error, '독서 궁합을 분석하는 중 오류가 발생했어요.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader
        className='mb-8'
        above={
          <Button asChild variant='outline' size='sm'>
            <Link href={`/${username}`}>← {targetName}님의 서재로</Link>
          </Button>
        }
        title='독서 궁합'
        description={`${targetName}님과 나, 얼마나 닮은 독서가일까요?`}
      />

      {/* 분석 중에는 인트로·결과 대신 책장 로딩 화면 — 처음 분석이든 다시 분석이든 같다 */}
      {isAnalyzing ? (
        <ChemistryLoading targetName={targetName} progress={progress} />
      ) : analysis ? (
        <CompatibilityResult
          analysis={analysis}
          targetName={targetName}
          username={username}
          recommendationsForMe={recommendationsForMe}
          recommendationsForTarget={recommendationsForTarget}
          isCurrentUserFirst={isCurrentUserFirst}
          compatibilityRemaining={compatibilityRemaining}
          shelfChanged={shelfChanged}
          legacyType={legacyType}
          myName={myName}
          myPhotoUrl={myPhotoUrl}
          targetPhotoUrl={targetPhotoUrl}
          onReanalyze={() => setIsDialogOpen(true)}
        />
      ) : (
        <CompatibilityIntro
          targetName={targetName}
          myBooksCount={myBooksCount}
          targetBooksCount={targetBooksCount}
          hasEnoughBooks={hasEnoughBooks}
          compatibilityRemaining={compatibilityRemaining}
          canAnalyze={canAnalyze}
          onAnalyze={() => setIsDialogOpen(true)}
        />
      )}

      {/* 분석 확인 다이얼로그 */}
      <AlertDialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>독서 궁합 분석</AlertDialogTitle>
            <AlertDialogDescription>
              AI가 두 분의 책장을 나란히 읽고 독서 궁합을 분석해요. 약 30초 정도
              걸려요. 시작할까요?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>다음에요</AlertDialogCancel>
            <AlertDialogAction onClick={() => runAnalysis(!!analysis)}>
              분석 시작
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
};

// ─── 인트로 (아직 분석 결과가 없을 때) ───

type CompatibilityIntroProps = {
  targetName: string;
  myBooksCount: number;
  targetBooksCount: number;
  hasEnoughBooks: boolean;
  compatibilityRemaining: number;
  canAnalyze: boolean;
  onAnalyze: () => void;
};

const CompatibilityIntro = ({
  targetName,
  myBooksCount,
  targetBooksCount,
  hasEnoughBooks,
  compatibilityRemaining,
  canAnalyze,
  onAnalyze,
}: CompatibilityIntroProps) => (
  <Card>
    <CardContent className='py-12 text-center'>
      <BookCopy className='mx-auto mb-4 h-9 w-9 text-text-subtle' />
      <h2 className='mb-2 heading-2'>두 사람의 책장을 나란히 놓아볼까요?</h2>
      <p className='mb-8 text-sm text-text-body'>
        겹치는 관심사와 서로 다른 결을 찾아, 서로의 책장에서 건네줄 책까지 골라
        드려요.
      </p>

      {/* 분석 조건 안내 — ✅ 이모지 대신 lucide Check */}
      <div className='mx-auto mb-8 max-w-sm rounded-lg bg-sunken p-4 text-left text-sm'>
        <p className='mb-2 font-medium text-text-strong'>
          양쪽 모두 완독한 책(별점 포함)이 {MIN_BOOKS}권 이상이면 분석할 수
          있어요.
        </p>
        <BookCountRow
          label='나의 책'
          count={myBooksCount}
          isEnough={myBooksCount >= MIN_BOOKS}
        />
        <BookCountRow
          label={`${targetName}님의 공개된 책`}
          count={targetBooksCount}
          isEnough={targetBooksCount >= MIN_BOOKS}
        />
      </div>

      <Button size='lg' disabled={!canAnalyze} onClick={onAnalyze}>
        궁합 분석하기
      </Button>
      {!hasEnoughBooks ? (
        <p className='mt-3 text-sm text-text-subtle'>
          아직 책이 조금 부족해요. 책장이 더 쌓이면 다시 만나요.
        </p>
      ) : compatibilityRemaining <= 0 ? (
        <p className='mt-3 text-sm text-text-subtle'>
          {USAGE_LIMIT_EXCEEDED_MESSAGE}
        </p>
      ) : (
        <p className='mt-3 text-sm text-text-subtle'>
          이번 달 {compatibilityRemaining}/{MONTHLY_LIMIT}회 남았어요.
        </p>
      )}
    </CardContent>
  </Card>
);

// 분석 조건 한 줄 — 충족 시 체크 아이콘
type BookCountRowProps = {
  label: string;
  count: number;
  isEnough: boolean;
};

const BookCountRow = ({ label, count, isEnough }: BookCountRowProps) => (
  <p className='flex items-center gap-1.5 text-text-subtle'>
    <span>
      {label}: {count}권
    </span>
    {isEnough && (
      <>
        <Check className='h-3.5 w-3.5 text-primary' />
        <span className='sr-only'>조건 충족</span>
      </>
    )}
  </p>
);

// ─── 결과 화면 ───

/** 케미 이미지를 그리는 동안의 문구 */
const CHEMISTRY_LOADING = {
  title: '독서 궁합 카드를 그리고 있어요',
  wait: '두 책장을 나란히 놓는 중…',
  slow: '조금만 기다려 주세요. 거의 다 됐어요.',
};

type CompatibilityResultProps = {
  analysis: CompatibilityAnalysis;
  targetName: string;
  /** 상대의 username — 공유 링크(상대 서재의 케미 화면)와 케미 이미지 주소에 쓴다 */
  username: string;
  recommendationsForMe: MutualRecommendation[];
  recommendationsForTarget: MutualRecommendation[];
  isCurrentUserFirst: boolean;
  compatibilityRemaining: number;
  shelfChanged: boolean;
  /** 결 정보가 없는 옛 분석 — 다시 분석하면 16타입·그림이 생긴다 */
  legacyType?: boolean;
  myName: string;
  myPhotoUrl: string | null;
  targetPhotoUrl: string | null;
  onReanalyze: () => void;
};

/**
 * 케미 결과 — 취향 분석 결과와 같은 "책 한 쪽" 모양(2026-12-05 HJ A안).
 *
 * 읽는 순서 = 누구와 누구(프로필·점수 링·이름·키워드) → 공유·알리기 → 케미 이야기 →
 * 닮은 점·넓혀 줄 부분 → 두 사람의 결 → 서로에게 건네는 책(두 장 나란히) → 다시 분석.
 * 예전엔 같은 모양 카드 네 장이 이어져 어디가 핵심인지 안 보였다.
 */
const CompatibilityResult = ({
  analysis,
  targetName,
  username,
  recommendationsForMe,
  recommendationsForTarget,
  isCurrentUserFirst,
  compatibilityRemaining,
  shelfChanged,
  legacyType = false,
  myName,
  myPhotoUrl,
  targetPhotoUrl,
  onReanalyze,
}: CompatibilityResultProps) => {
  const { similarity_analysis: similarity } = analysis;
  const typeBand = getCompatibilityTypeByScore(analysis.compatibility_score);
  // 16타입 — 결 정보가 있는 새 결과만. 옛 결과는 5구간 이름·문장 그대로
  const matchType = getCompatibilityMatchType(
    analysis.compatibility_score,
    similarity.match_kind
  );
  // 점수 구간 색 — 오늘의 문장과 같은 파랑·민트·보라. 큰 면은 만들지 않고 링·숫자·점에만 쓴다
  const toneColor =
    SCORE_TONE_COLORS[getScoreTone(analysis.compatibility_score)];

  // reading_patterns의 user1/user2는 정렬된 쌍 기준 → 내 것/상대 것으로 매핑
  const myPattern = isCurrentUserFirst
    ? similarity.reading_patterns.user1
    : similarity.reading_patterns.user2;
  const targetPattern = isCurrentUserFirst
    ? similarity.reading_patterns.user2
    : similarity.reading_patterns.user1;

  // AI가 만든 자유 문장에는 익명 라벨(user1/user2)이 그대로 남아 있다.
  // 화면에 뿌리기 직전에 보는 사람 기준으로 바꾼다 (저장값은 익명 그대로 둔다 —
  // 같은 결과를 상대가 열면 '나'가 반대쪽이어야 하기 때문이다)
  const labelNames = isCurrentUserFirst
    ? { first: '나', second: `${targetName}님` }
    : { first: `${targetName}님`, second: '나' };
  const label = (text: string) =>
    replaceUserLabels(normalizeCompatibilityWording(text), labelNames);

  const keywords = similarity.common_interests.map(label);

  return (
    <div className='space-y-6'>
      <article
        className={cn(
          'mx-auto max-w-2xl rounded-3xl border border-line-soft bg-card p-5 pl-6 shadow-sm sm:p-8 sm:pl-10',
          bookStyles.page
        )}
      >
        {/* 1. 타입과 공유 — 한 줄 설명 뒤에 공유 버튼, 키워드와 점수 */}
        <p className='text-center text-xs font-semibold tracking-[0.08em] text-primary'>
          두 책장을 나란히 놓고 본 결
        </p>
        <ProfilePair
          me={{ name: myName, photoUrl: myPhotoUrl }}
          target={{ name: targetName, photoUrl: targetPhotoUrl }}
        />
        {matchType && (
          // 타입 그림 — 장식이라 alt 비움(이름은 아래 제목이 말한다). 높이만 고정, 너비는 원본 비율
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={matchType.imageSrc}
            alt=''
            width={160}
            height={160}
            loading='lazy'
            decoding='async'
            className='mx-auto mt-4 h-28 w-auto max-w-full object-contain sm:h-36'
          />
        )}
        <h2 className='heading-1 mt-3 text-center break-keep text-text-strong'>
          {matchType?.name ??
            normalizeCompatibilityWording(analysis.compatibility_type)}
        </h2>
        <p className='mt-2 text-center text-base leading-snug font-semibold break-keep text-text-strong'>
          {matchType?.tagline ?? typeBand.tagline}
        </p>

        <ShareActions
          analysis={analysis}
          viewerId={
            isCurrentUserFirst ? analysis.user_id_1 : analysis.user_id_2
          }
          targetName={targetName}
          username={username}
        />

        {keywords.length > 0 && (
          <ul className='mt-4 flex flex-wrap justify-center gap-1.5'>
            {keywords.map((keyword) => (
              <li
                key={keyword}
                className='inline-flex items-center gap-1.5 rounded-full bg-sunken px-3 py-1 text-sm font-semibold break-keep text-text-strong'
              >
                <span
                  aria-hidden
                  className='size-1.5 rounded-full'
                  style={{ backgroundColor: toneColor }}
                />
                #{keyword}
              </li>
            ))}
          </ul>
        )}

        <div className='mt-6 flex justify-center'>
          <ScoreRing score={analysis.compatibility_score} color={toneColor} />
        </div>

        {/* 2. 케미 이야기 — AI 가 쓴 긴 설명(300~500자) */}
        <section className='mt-10'>
          <ChapterTitle>두 책장의 이야기</ChapterTitle>
          <p className='mt-3 text-[1.0625rem] leading-[1.9] break-keep whitespace-pre-wrap text-text-body'>
            {label(analysis.compatibility_description)}
          </p>
        </section>

        {/* 3. 닮은 점·넓혀 줄 부분 */}
        <section className='mt-10 grid gap-4 md:grid-cols-2'>
          <div className='rounded-2xl bg-sunken p-4'>
            <h3 className='mb-2 flex items-center gap-1.5 font-semibold text-primary'>
              <Heart aria-hidden className='h-4 w-4' />
              닮은 점
            </h3>
            <ul className='space-y-1.5 text-sm leading-relaxed break-keep text-text-body'>
              {similarity.commonalities.map((item) => (
                <li key={item}>· {label(item)}</li>
              ))}
            </ul>
          </div>
          <div className='rounded-2xl bg-sunken p-4'>
            <h3 className='mb-2 flex items-center gap-1.5 font-semibold text-text-strong'>
              <Sprout aria-hidden className='h-4 w-4 text-text-subtle' />
              서로를 넓혀줄 부분
            </h3>
            <ul className='space-y-1.5 text-sm leading-relaxed break-keep text-text-body'>
              {similarity.differences.map((item) => (
                <li key={item}>· {label(item)}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* 4. 두 사람의 결 — 읽는 모양 */}
        <section className='mt-10'>
          <ChapterTitle>두 사람의 독서 결</ChapterTitle>
          <div className='mt-3 grid gap-2.5 md:grid-cols-2'>
            <div className='rounded-2xl bg-primary/10 p-4'>
              <p className='text-xs font-semibold text-primary'>나</p>
              <p className='mt-1 text-[0.95rem] leading-relaxed font-medium break-keep text-text-strong'>
                {label(myPattern)}
              </p>
            </div>
            <div className='rounded-2xl bg-[color-mix(in_srgb,var(--mint)_18%,transparent)] p-4'>
              <p className='text-xs font-semibold text-primary'>
                {targetName} 님
              </p>
              <p className='mt-1 text-[0.95rem] leading-relaxed font-medium break-keep text-text-strong'>
                {label(targetPattern)}
              </p>
            </div>
          </div>
        </section>

        {/* 5. 서로에게 건네는 책 — 각자의 책장에서 한 권씩, 두 장 나란히(12/5 HJ B 형태) */}
        <RecommendationList
          title='서로에게 건네는 책'
          description='각자의 책장에서 상대에게 한 권씩 골랐어요.'
          items={[
            { from: '내 책장에서', rec: recommendationsForTarget[0] },
            {
              from: `${targetName}님의 책장에서`,
              rec: recommendationsForMe[0],
            },
          ]}
          label={label}
        />

        <p
          className={cn(
            'mt-10 flex justify-between pt-3 text-[11px] text-text-subtle',
            bookStyles.folio
          )}
        >
          <span>page0127.</span>
          <span>AI 독서 궁합</span>
        </p>
      </article>

      {/* 6. 재분석 — 책장이 그대로면 버튼 없이 안내만(12/5 HJ: 같은 결과에 횟수·비용을 쓰지 않게) */}
      <div className='mx-auto flex max-w-2xl items-center justify-between gap-3 rounded-xl bg-sunken p-4'>
        <p className='text-sm text-muted-foreground'>
          분석일: {new Date(analysis.created_at).toLocaleDateString('ko-KR')} —{' '}
          {!shelfChanged
            ? '마지막 분석 뒤 두 책장이 그대로예요. 책이 더 쌓이면 다시 분석할 수 있어요.'
            : compatibilityRemaining > 0
              ? legacyType
                ? '새로 생긴 타입과 그림을 받으려면 다시 분석해보세요.'
                : '책장이 더 쌓였다면 다시 분석해보세요.'
              : USAGE_LIMIT_EXCEEDED_MESSAGE}
        </p>
        {shelfChanged && (
          <Button
            variant='outline'
            size='sm'
            className='shrink-0'
            disabled={compatibilityRemaining <= 0}
            onClick={onReanalyze}
          >
            다시 분석하기
          </Button>
        )}
      </div>
    </div>
  );
};

// ─── 프로필 두 장 + 점수 링 ───

type Person = { name: string; photoUrl: string | null };

const PersonAvatar = ({
  person,
  className,
}: {
  person: Person;
  className?: string;
}) => (
  <Avatar
    className={cn(
      'size-16 border-[3px] border-card ring-1 ring-line',
      className
    )}
  >
    <AvatarImage src={person.photoUrl ?? undefined} alt='' />
    <AvatarFallback className='bg-primary/10 text-lg font-bold text-primary'>
      {nameInitials(person.name, 1)}
    </AvatarFallback>
  </Avatar>
);

/** 나와 상대 — 겹쳐 놓은 두 프로필, 점수 링 바로 위 */
const ProfilePair = ({ me, target }: { me: Person; target: Person }) => (
  <div className='mt-4 flex flex-col items-center'>
    <div className='flex -space-x-3'>
      <PersonAvatar person={me} />
      <PersonAvatar person={target} />
    </div>
    <p className='mt-2 text-sm break-keep text-text-subtle'>
      나 <span aria-hidden>&amp;</span>
      <span className='sr-only'>와</span> {target.name}님
    </p>
  </div>
);

const RING_SIZE = 148;
const RING_STROKE = 12;

/** 점수 링 — 12시에서 시작해 점수만큼 채운다. 장식이라 숫자가 스크린 리더에 읽힌다 */
const ScoreRing = ({ score, color }: { score: number; color: string }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const r = (RING_SIZE - RING_STROKE) / 2 - 1;
  const c = 2 * Math.PI * r;
  const mid = RING_SIZE / 2;
  return (
    <div
      className='relative'
      style={{ width: RING_SIZE, height: RING_SIZE }}
      role='img'
      aria-label={`AI 독서 궁합 ${clamped}점`}
    >
      <svg width={RING_SIZE} height={RING_SIZE} aria-hidden>
        <circle
          cx={mid}
          cy={mid}
          r={r}
          fill='none'
          strokeWidth={RING_STROKE}
          stroke={color}
          strokeOpacity={0.15}
        />
        {clamped > 0 && (
          <circle
            cx={mid}
            cy={mid}
            r={r}
            fill='none'
            strokeWidth={RING_STROKE}
            strokeLinecap='round'
            strokeDasharray={`${(c * clamped) / 100} ${c}`}
            transform={`rotate(-90 ${mid} ${mid})`}
            stroke={color}
          />
        )}
      </svg>
      <div
        aria-hidden
        className='absolute inset-0 flex flex-col items-center justify-center'
      >
        <span className='text-[11px] font-bold tracking-[0.08em] text-text-subtle'>
          AI 독서 궁합
        </span>
        <span
          className='text-5xl leading-none font-extrabold'
          style={{ color }}
        >
          {clamped}
        </span>
      </div>
    </div>
  );
};

// ─── 서로에게 건네는 책 ───

type RecommendationListProps = {
  title: string;
  description: string;
  /** 방향마다 한 권 — 추천이 없는 방향(rec 없음)은 건너뛴다 */
  items: { from: string; rec: MutualRecommendation | undefined }[];
  /** 추천 이유에도 user1/user2 라벨이 섞여 있어 같은 치환을 거친다 */
  label: (text: string) => string;
};

const RecommendationList = ({
  title,
  description,
  items,
  label,
}: RecommendationListProps) => {
  const shown = items.filter(
    (item): item is { from: string; rec: MutualRecommendation } => !!item.rec
  );
  if (shown.length === 0) return null;

  return (
    <section className='mt-10'>
      <ChapterTitle>{title}</ChapterTitle>
      <p className='mt-1.5 text-sm text-text-subtle'>{description}</p>
      {/* 넓으면 두 장 나란히, 좁은 화면(<sm)은 한 장씩 — 글이 4~5줄로 접히지 않게(12/5 HJ). 한 권뿐이면 가운데 한 장 */}
      <ul
        className={cn(
          'mt-3 grid gap-2.5',
          shown.length > 1
            ? 'grid-cols-1 sm:grid-cols-2'
            : 'mx-auto grid-cols-1 sm:max-w-[50%]'
        )}
      >
        {shown.map(({ from, rec }, index) => (
          <li
            key={rec.id}
            // 테두리 대신 면으로 — 왼쪽(내 책장)은 파란 tint, 오른쪽(상대)은 옅은 민트 tint(12/5 HJ).
            // 큰 면은 쨍한 민트가 아니라 옅게(no-mint-fill)
            className={cn(
              'flex flex-col items-center rounded-2xl p-3 text-center',
              index === 0
                ? 'bg-primary/10'
                : 'bg-[color-mix(in_srgb,var(--mint)_18%,transparent)]'
            )}
          >
            <p className='text-xs font-semibold break-keep text-primary'>
              {from}
            </p>
            {/* 표지가 없으면 아무것도 그리지 않는다 — 추천 목록이라 빈 상자를 세우지 않는다 */}
            {rec.cover_image && (
              <div className='mt-3'>
                {/* 판형을 크롭하지 않는다 — 높이만 고정하고 너비는 원본 비율대로 */}
                <BookCover
                  {...toCoverSource(rec)}
                  title={rec.title}
                  decorative
                  size='lg'
                />
              </div>
            )}
            <h4 className='mt-3 text-sm font-bold break-keep text-text-strong'>
              {rec.title}
            </h4>
            {rec.author && (
              <p className='mt-0.5 text-xs break-keep text-text-subtle'>
                {rec.author}
              </p>
            )}
            <p className='mt-2 text-xs leading-relaxed break-keep text-text-body'>
              {label(rec.reason)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
};

// ─── 공유·상대에게 알리기 (2026-11-24 HJ A안, 12/5 한 줄·말풍선) ───

/**
 * 결과는 분석한 사람만 본다. "○○ 님에게 알리기"를 누르면 상대도 같은 결과를 보고 알림을 받는다.
 * 결과를 먼저 보고 나서 알릴지 고르게 한 이유: 분석 전에 물으면 결과가 어색해도 이미 보낸 뒤다.
 *
 * 12/5 HJ: 공유와 알리기를 한 줄에 크게 놓고, "알리기 전까지는 나만 볼 수 있어요"는 알리기 버튼을
 * 가리키는 말풍선으로 — 작은 회색 글씨라 안 보였다.
 */
const ShareActions = ({
  analysis,
  viewerId,
  targetName,
  username,
}: {
  analysis: CompatibilityAnalysis;
  viewerId: string;
  targetName: string;
  username: string;
}) => {
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);
  const state = toShareViewState(analysis, viewerId);

  const notify = async () => {
    setIsSending(true);
    try {
      await apiClient.post('/compatibility/share', {
        analysisId: analysis.id,
      });
      toast.success(`${targetName}님에게 알렸어요`);
      trackEvent('chemistry_notify');
      router.refresh();
    } catch (error) {
      toastApiError(error, '알리지 못했어요.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className='mt-4'>
      {/* 좁은 화면(<sm)은 버튼을 한 줄에 하나씩 — 이름이 …로 잘리지 않게(12/5 HJ) */}
      <div className='flex flex-col gap-2 sm:flex-row sm:items-start'>
        <ShareSheetButton
          location='chemistry'
          path={`/${username}/compatibility`}
          linkLabel='궁합 링크 보내기'
          imagePath={`/${username}/compatibility/story-image`}
          fileName={`page0127-chemistry-${username}.png`}
          title={`${targetName}님과의 독서 궁합`}
          sheetTitle='독서 궁합 공유하기'
          triggerLabel='독서 궁합 공유하기'
          // 흰 바탕·회색 테두리·살짝 그림자 — 회색 면 칩·말풍선과 헷갈리지 않게(12/5 HJ)
          triggerClassName='w-full min-w-0 border sm:flex-1 border-line bg-card whitespace-nowrap shadow-sm hover:bg-sunken'
          prominent
          loadingMessages={CHEMISTRY_LOADING}
          description={`링크를 받은 친구는 ${targetName}님과의 독서 궁합을 볼 수 있어요.`}
        />
        {state === 'can-share' && (
          // 말풍선은 이 버튼 바로 아래에만 — 위쪽 꼬리가 버튼 가운데를 가리킨다(12/5 HJ "작게, 해당 버튼에만")
          <div className='flex min-w-0 flex-col sm:flex-1'>
            <Button
              size='lg'
              className='w-full min-w-0 gap-1.5 whitespace-nowrap'
              onClick={notify}
              disabled={isSending}
            >
              {isSending ? (
                <Loader2 aria-hidden className='size-4 animate-spin' />
              ) : (
                <Bell aria-hidden className='size-4' />
              )}
              <span className='truncate'>{targetName}님에게 알리기</span>
            </Button>
            <p className='relative mt-2 rounded-lg bg-sunken px-2 py-1.5 text-center text-xs leading-snug break-keep text-text-body'>
              <span
                aria-hidden
                className='absolute -top-1 left-1/2 size-2 -translate-x-1/2 rotate-45 bg-sunken'
              />
              알리기 전까지는 나만 볼 수 있어요
            </p>
          </div>
        )}
        {state === 'shared' && (
          <Button
            size='lg'
            variant='outline'
            className='w-full min-w-0 gap-1.5 border-line bg-card whitespace-nowrap shadow-sm sm:flex-1'
            disabled
          >
            <Check aria-hidden className='size-4 text-primary' />
            <span className='truncate'>{targetName}님에게 알렸어요</span>
          </Button>
        )}
      </div>

      {state === 'received' && (
        <p className='mt-3 text-center text-sm text-text-subtle'>
          {targetName}님이 보내 준 결과예요
        </p>
      )}
    </div>
  );
};
