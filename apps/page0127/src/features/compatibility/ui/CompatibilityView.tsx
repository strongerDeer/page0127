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
  CardHeader,
  CardTitle,
} from '@repo/ui';
import { BookCover, PageContainer, PageHeader } from '@repo/ui';
import {
  Bell,
  BookCopy,
  BookOpen,
  Check,
  Gift,
  Heart,
  Loader2,
  MessageCircle,
  Sprout,
} from 'lucide-react';
import { toast } from 'sonner';

import { apiClient } from '@/shared/api/client';
import { toastApiError } from '@/shared/api/demoReadOnly';
import { postAnalysisStream } from '@/shared/api/postAnalysisStream';
import {
  MONTHLY_LIMIT,
  USAGE_LIMIT_EXCEEDED_MESSAGE,
} from '@/shared/lib/aiUsageMessages';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { toCoverSource } from '@/entities/book';
import { replaceUserLabels } from '@/entities/compatibility/lib/replaceUserLabels';
import { COMPATIBILITY_MIN_BOOKS as MIN_BOOKS } from '@/entities/compatibility/model/analysisGate';
import { getCompatibilityTypeByScore } from '@/entities/compatibility/model/compatibilityTypes';
import { toShareViewState } from '@/entities/compatibility/model/share';

import { ShareSheetButton } from '@/features/share';

import { ChemistryLoading } from './ChemistryLoading';

import type {
  CompatibilityAnalysis,
  MutualRecommendation,
} from '@/entities/compatibility/types';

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
      toast.success('케미 분석이 나왔어요!');
      trackEvent('chemistry_run', { rerun: force });
      router.refresh();
    } catch (error) {
      toastApiError(error, '케미 분석 중 오류가 발생했어요.');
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
        title='독서 케미'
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
            <AlertDialogTitle>독서 케미 분석</AlertDialogTitle>
            <AlertDialogDescription>
              AI가 두 분의 책장을 나란히 읽고 케미를 분석해요. 약 30초 정도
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
        케미 분석하기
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
  title: '케미 카드를 그리고 있어요',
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
  onReanalyze: () => void;
};

const CompatibilityResult = ({
  analysis,
  targetName,
  username,
  recommendationsForMe,
  recommendationsForTarget,
  isCurrentUserFirst,
  compatibilityRemaining,
  shelfChanged,
  onReanalyze,
}: CompatibilityResultProps) => {
  const { similarity_analysis: similarity } = analysis;
  const typeBand = getCompatibilityTypeByScore(analysis.compatibility_score);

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
  const label = (text: string) => replaceUserLabels(text, labelNames);

  return (
    <div className='space-y-6'>
      {/* 1. 점수 카드 — 짧게(점수·타입·한 줄·공유). 긴 설명은 아래 "케미 이야기"로 뗐다(12/4 HJ B안) */}
      <Card>
        <CardContent className='py-8 text-center'>
          <p className='text-sm font-bold text-primary'>
            AI 독서 케미 · {analysis.compatibility_score}점
          </p>
          <p className='mt-1 text-2xl font-bold text-text-strong'>
            {analysis.compatibility_type}
          </p>
          <p className='mt-2 text-text-subtle'>{typeBand.tagline}</p>
          {/* 이미지는 나와 상대 둘의 케미(로그인한 나만 그릴 수 있다).
              링크는 상대 서재의 케미 화면 — 받은 사람이 열면 "그 사람과 나의 케미"를 볼 수 있다 */}
          <div className='mt-6 flex justify-center'>
            <ShareSheetButton
              location='chemistry'
              path={`/${username}/compatibility`}
              imagePath={`/${username}/compatibility/story-image`}
              fileName={`page0127-chemistry-${username}.png`}
              title={`${targetName}님과의 독서 케미`}
              sheetTitle='케미 공유하기'
              triggerLabel='케미 공유하기'
              loadingMessages={CHEMISTRY_LOADING}
            />
          </div>
          <ShareWithPartner
            analysis={analysis}
            viewerId={
              isCurrentUserFirst ? analysis.user_id_1 : analysis.user_id_2
            }
            targetName={targetName}
          />
        </CardContent>
      </Card>

      {/* 2. 서로에게 건네는 책 — 각자의 책장에서 한 권씩(12/4 HJ). 둘에게만 있는 결과라 점수 바로 아래 */}
      <RecommendationList
        title='서로에게 건네는 책'
        description='각자의 책장에서 상대에게 한 권씩 골랐어요.'
        items={[
          {
            from: `${targetName}님의 책장에서`,
            rec: recommendationsForMe[0],
          },
          { from: '내 책장에서', rec: recommendationsForTarget[0] },
        ]}
        label={label}
      />

      {/* 3. 케미 이야기 — AI 가 쓴 긴 설명(300~500자). 점수 카드에서 떼어 왼쪽 정렬로 읽히게 */}
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-base'>
            <MessageCircle className='h-4.5 w-4.5 text-text-subtle' />
            케미 이야기
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className='whitespace-pre-wrap leading-relaxed text-text-body'>
            {label(analysis.compatibility_description)}
          </p>
        </CardContent>
      </Card>

      {/* 4. 두 사람의 독서 패턴 */}
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-base'>
            <BookOpen className='h-4.5 w-4.5 text-text-subtle' />두 사람의 독서
            패턴
          </CardTitle>
        </CardHeader>
        <CardContent className='space-y-6'>
          <div className='grid gap-4 md:grid-cols-2'>
            <div className='rounded-lg bg-sunken p-4'>
              <p className='text-sm text-text-subtle'>나</p>
              <p className='mt-1 font-medium text-text-strong'>
                {label(myPattern)}
              </p>
            </div>
            <div className='rounded-lg bg-sunken p-4'>
              <p className='text-sm text-text-subtle'>{targetName} 님</p>
              <p className='mt-1 font-medium text-text-strong'>
                {label(targetPattern)}
              </p>
            </div>
          </div>

          {similarity.common_interests.length > 0 && (
            <div>
              <p className='mb-2 text-sm text-text-subtle'>
                함께 좋아하는 주제
              </p>
              <div className='flex flex-wrap gap-2'>
                {similarity.common_interests.map((interest) => (
                  <span
                    key={interest}
                    className='rounded-full border border-line px-3 py-1 text-sm text-text-body'
                  >
                    {label(interest)}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className='grid gap-4 md:grid-cols-2'>
            <div>
              <h3 className='mb-2 flex items-center gap-1.5 font-medium text-primary'>
                <Heart className='h-4 w-4' />
                닮은 점
              </h3>
              <ul className='space-y-1 text-sm text-text-body'>
                {similarity.commonalities.map((item) => (
                  <li key={item}>• {label(item)}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className='mb-2 flex items-center gap-1.5 font-medium text-text-strong'>
                <Sprout className='h-4 w-4 text-text-subtle' />
                서로를 넓혀줄 부분
              </h3>
              <ul className='space-y-1 text-sm text-text-body'>
                {similarity.differences.map((item) => (
                  <li key={item}>• {label(item)}</li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 5. 재분석 — 책장이 그대로면 버튼 없이 안내만(12/5 HJ: 같은 결과에 횟수·비용을 쓰지 않게) */}
      <div className='flex items-center justify-between gap-3 rounded-xl bg-sunken p-4'>
        <p className='text-sm text-muted-foreground'>
          분석일: {new Date(analysis.created_at).toLocaleDateString('ko-KR')} —{' '}
          {!shelfChanged
            ? '마지막 분석 뒤 두 책장이 그대로예요. 책이 더 쌓이면 다시 분석할 수 있어요.'
            : compatibilityRemaining > 0
              ? '책장이 더 쌓였다면 다시 분석해보세요.'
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
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2 text-base'>
          <Gift className='h-4.5 w-4.5 text-text-subtle' />
          {title}
        </CardTitle>
        <p className='text-sm text-text-subtle'>{description}</p>
      </CardHeader>
      <CardContent>
        <div className='space-y-4'>
          {shown.map(({ from, rec }) => (
            <div
              key={rec.id}
              className='flex gap-4 border-t border-line-soft pt-4 first:border-0 first:pt-0'
            >
              {/* 표지가 없으면 아무것도 그리지 않는다 — 추천 목록이라 빈 상자를
                  세우지 않는다. 그래서 BookCover 의 대체 조판을 쓰지 않고 가드를 남긴다 */}
              {rec.cover_image && (
                // 판형을 크롭하지 않는다 — 높이만 고정하고 너비는 원본 비율대로
                <BookCover
                  {...toCoverSource(rec)}
                  title={rec.title}
                  decorative
                  size='lg'
                />
              )}
              <div className='flex-1'>
                <p className='text-xs font-medium text-primary'>{from}</p>
                <h4 className='mt-0.5 font-medium text-text-strong'>
                  {rec.title}
                </h4>
                {rec.author && (
                  <p className='text-sm text-text-subtle'>{rec.author}</p>
                )}
                <p className='mt-2 text-sm leading-relaxed text-text-body'>
                  {label(rec.reason)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

// ─── 상대에게 알리기 (2026-11-24 HJ A안) ───

/**
 * 결과는 분석한 사람만 본다. 여기서 "○○ 님에게 알리기"를 누르면 상대도 같은 결과를 보고 알림을 받는다.
 * 결과를 먼저 보고 나서 알릴지 고르게 한 이유: 분석 전에 물으면 결과가 어색해도 이미 보낸 뒤다.
 */
const ShareWithPartner = ({
  analysis,
  viewerId,
  targetName,
}: {
  analysis: CompatibilityAnalysis;
  viewerId: string;
  targetName: string;
}) => {
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);
  const state = toShareViewState(analysis, viewerId);

  if (state === 'none') return null;

  if (state === 'received') {
    return (
      <p className='mt-4 text-sm text-text-subtle'>
        {targetName}님이 보내 준 결과예요
      </p>
    );
  }

  if (state === 'shared') {
    return (
      <p className='mt-4 inline-flex items-center gap-1.5 text-sm text-text-subtle'>
        <Check aria-hidden className='size-4 text-primary' />
        {targetName} 님에게 알렸어요
      </p>
    );
  }

  const share = async () => {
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
    <div className='mt-4 flex flex-col items-center gap-1.5'>
      <Button variant='outline' onClick={share} disabled={isSending}>
        {isSending ? (
          <Loader2 aria-hidden className='size-4 animate-spin' />
        ) : (
          <Bell aria-hidden className='size-4' />
        )}
        {targetName} 님에게 알리기
      </Button>
      <p className='text-xs text-text-subtle'>
        알리기 전까지는 나만 볼 수 있어요
      </p>
    </div>
  );
};
