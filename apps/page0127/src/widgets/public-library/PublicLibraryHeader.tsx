'use client';

import { useState } from 'react';

import Image from 'next/image';
import { useRouter } from 'next/navigation';

import { Button, isPreOptimizedImageSrc } from '@repo/ui';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@repo/ui';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  LibraryBig,
  Loader2,
  Pencil,
  Quote,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';

import { toastApiError } from '@/shared/api/demoReadOnly';
import {
  type AnalysisProgress,
  postAnalysisStream,
} from '@/shared/api/postAnalysisStream';
import { USAGE_LIMIT_EXCEEDED_MESSAGE } from '@/shared/lib/aiUsageMessages';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { LIBRARY_TASTE_ENTRY } from '@/shared/lib/experiment/heroVariant';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { COMPATIBILITY_MIN_BOOKS } from '@/entities/compatibility/model/analysisGate';
import { isOfficialUsername } from '@/entities/profile/model/officialLibrary';
import {
  TASTE_ANALYSIS_BOOK_LABEL,
  TASTE_ANALYSIS_MIN_BOOKS,
  TASTE_REANALYZE_MIN_NEW_BOOKS,
} from '@/entities/taste-analysis/model/analysisGate';
import {
  getPersonalityImage,
  PERSONALITY_TEASER_IMAGE,
} from '@/entities/taste-analysis/model/personalityImages';

import { FollowButton, FollowListModal, FollowStats } from '@/features/follow';
import { coachTarget } from '@/features/onboarding';
import { toLockedAnalysisMessage } from '@/features/rating-nudge';
import { ShareButton, ShareSheetButton } from '@/features/share';
import { TasteAnalysisLoading } from '@/features/taste-analysis/ui/TasteAnalysisLoading';

import { LibraryFeatureBanner } from './LibraryFeatureBanner';
import {
  isReanalyzeLocked,
  toTasteBannerDescription,
} from './model/featureBanner';
import { type ReaderCard, toIdentityLabel } from './model/readerCard';
import { TasteEvidenceStrip } from './TasteEvidenceStrip';

import type { FollowSnapshot } from '@/entities/follow';
import type { PublicTasteHistoryItem } from '@/entities/taste-analysis/types';
import type { PublicTasteTestBadge } from '@/entities/taste-test/server';
import type { RatingNudge } from '@/features/rating-nudge';

import styles from './PublicLibraryHeader.module.css';

/** 서재 '나는?' 버튼 → 독서 성향 테스트. from 은 GA taste_test_start 의 location 이 된다 */
const LIBRARY_TASTE_TEST_PATH = `/taste-test?from=${LIBRARY_TASTE_ENTRY}`;

type Profile = {
  id: string;
  nickname: string | null;
  bio: string | null;
  photo_url: string | null;
};

type PublicLibraryHeaderProps = {
  profile: Profile;
  username: string;
  isOwnProfile: boolean;
  compatibilityBookCount: number;
  currentUserId?: string;
  /** 취향 분석 가능한 책 권수 (평가를 남긴 완독 책) — 소유자 전용, 방문자는 0 */
  analyzableBookCount: number;
  /** 마지막 분석 이후 새로 추가된 분석 가능 책 권수 — 분석 이력이 없으면 null */
  newBooksSinceLastAnalysis: number | null;
  /** 취향 분석 이력 (최신순 최대 10건) — 공개 칸만, 방문자에게도 채워진다 */
  analysisHistory: PublicTasteHistoryItem[];
  /** 주인이 공개로 둔 성향 테스트 최근 결과 — 숫자 줄의 작은 칩, 없으면 null */
  publicTasteTest: PublicTasteTestBadge | null;
  /** 이번 달 취향분석 남은 횟수 (0~3) — 방문자는 항상 0 */
  tasteAnalysisRemaining: number;
  /** 별점만 남기면 취향 분석이 열리는 책이 있을 때 — 소유자 전용, 없으면 null */
  ratingNudge: RatingNudge | null;
  /** 독서 명함 — 성향 이름(주인공)과 숫자 한 줄. 공유 카드(OG)와 같은 규칙 */
  readerCard: ReaderCard;
  /** 서버가 함께 읽은 팔로우 숫자·여부 — null 이면 브라우저가 불러온다 */
  followSnapshot: FollowSnapshot | null;
  /** 공개된 완독·읽는 중 책이 하나라도 있는지 — 없으면 이미지 없이 링크만 공유한다 */
  hasShareableBooks: boolean;
};

export const PublicLibraryHeader = ({
  profile,
  username,
  isOwnProfile,
  compatibilityBookCount,
  currentUserId,
  analyzableBookCount,
  newBooksSinceLastAnalysis,
  analysisHistory,
  publicTasteTest,
  tasteAnalysisRemaining,
  ratingNudge,
  readerCard,
  followSnapshot,
  hasShareableBooks,
}: PublicLibraryHeaderProps) => {
  const router = useRouter();
  const [followersModalOpen, setFollowersModalOpen] = useState(false);
  const [followingModalOpen, setFollowingModalOpen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  // 서버 스트림이 알려 주는 단계·전체 진행률 — 분석 중 화면의 막대와 문구
  const [analysisProgress, setAnalysisProgress] =
    useState<AnalysisProgress | null>(null);
  const [isAnalyzeDialogOpen, setIsAnalyzeDialogOpen] = useState(false);
  const displayName = profile.nickname || username;

  const isTasteAnalysisUnlocked =
    analyzableBookCount >= TASTE_ANALYSIS_MIN_BOOKS;
  // 다시 분석까지 새 책이 모자라면 버튼부터 낮춰 보인다 — 눌러야 거절을 알게 하지 않는다
  const reanalyzeLocked = isReanalyzeLocked({
    hasHistory: analysisHistory.length > 0,
    newBooksSinceLastAnalysis,
    minNewBooks: TASTE_REANALYZE_MIN_NEW_BOOKS,
  });
  // 분석 버튼이 파란 주 버튼인지 — 열렸고, 다시 분석이 막히지 않았을 때만
  const isAnalyzePrimary = isTasteAnalysisUnlocked && !reanalyzeLocked;

  const handleAnalyzeTaste = () => {
    if (!isTasteAnalysisUnlocked) {
      // "필요합니다"(요건)가 아니라 "볼 수 있어요"(가까워진 보상)로 말한다.
      // 5권 게이트 자체는 AI 비용과 묶인 제품 결정이라 그대로 둔다.
      // "별점" 이 아니라 "평가" 라고 말하는 이유: 게이트가 세는 쿼리는
      // .not('rating','is',null) 이라 0점("평가 안 함")도 센다. 0점은 사용자가
      // 평가 컨트롤을 건드려 고른 상태이므로 "평가를 남긴" 은 사실이지만,
      // "별점을 남긴" 은 쿼리가 세지 않는 것을 약속하게 된다.
      // 별점만 남기면 되는 완독 책이 있으면 그 길을 먼저 말한다 — "더 모이면"만 들으면 책을 더 읽어야 하는 줄 안다
      toast.info(
        toLockedAnalysisMessage(
          ratingNudge,
          `${TASTE_ANALYSIS_BOOK_LABEL}이 ${TASTE_ANALYSIS_MIN_BOOKS - analyzableBookCount}권 더 모이면 취향 분석을 볼 수 있어요.`
        )
      );
      return;
    }

    if (reanalyzeLocked) {
      // 잘못한 게 아니라 아직 때가 아닌 것 — 빨간 error 가 아니라 info 로, 남은 권수(보상)로 말한다
      toast.info(
        `지난 분석 뒤로 ${TASTE_ANALYSIS_BOOK_LABEL}이 ${TASTE_REANALYZE_MIN_NEW_BOOKS - (newBooksSinceLastAnalysis ?? 0)}권 더 모이면 다시 분석할 수 있어요.`
      );
      return;
    }

    if (tasteAnalysisRemaining <= 0) {
      toast.error(USAGE_LIMIT_EXCEEDED_MESSAGE);
      return;
    }

    setIsAnalyzeDialogOpen(true);
  };

  const doAnalyzeTaste = async () => {
    setIsAnalyzing(true);

    try {
      setAnalysisProgress(null);
      await postAnalysisStream(
        '/taste-analysis/analyze',
        undefined,
        setAnalysisProgress
      );
      // 성공한 것만 센다 — 월 한도 초과나 실패는 "실행"이 아니다
      trackEvent('taste_analysis_run');
      toast.success('취향 분석이 나왔어요!');
      // 분석 성공으로 남은 횟수가 줄었으므로, 다른 화면으로 이동하기 전에
      // 이 라우트의 캐시를 무효화해둔다 — 나중에 "내 서재로" 등으로
      // 돌아왔을 때 남은 횟수가 갱신 전 값으로 보이는 것을 방지한다.
      router.refresh();
      router.push('/dashboard/taste-analysis');
    } catch (error) {
      toastApiError(error, '취향 분석 중 오류가 발생했어요.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 분석 버튼은 상단 배너(LibraryFeatureBanner) 안 주 버튼 자리 — 버튼 줄에선 약해 보였다(2026-11-24 HJ).
  // 분석 전엔 버튼 글자("취향 분석 3/5권")와 배너 설명 줄이 남은 권수를 알린다.
  const analyzeButton = isOwnProfile ? (
    <Button
      onClick={handleAnalyzeTaste}
      disabled={isAnalyzing}
      // 아직 열리지 않은 기능은 한 단계 낮춰 보인다 — 누르면 몇 권 남았는지 안내한다
      variant={isAnalyzePrimary ? 'default' : 'outline'}
      className={isAnalyzePrimary ? undefined : 'shadow-none'}
      {...coachTarget('taste-analysis')}
    >
      {isAnalyzing && <Loader2 className='h-4 w-4 animate-spin' />}
      {isAnalyzing
        ? '분석 중…'
        : isTasteAnalysisUnlocked
          ? // 남은 횟수는 배너 설명 줄("이번 달 n번 남음")로 옮겼다
            analysisHistory.length > 0
            ? reanalyzeLocked
              ? // 분석 전 "(3/5권)"과 같은 모양 — 새 책이 몇 권 모였는지
                `다시 분석 (${newBooksSinceLastAnalysis ?? 0}/${TASTE_REANALYZE_MIN_NEW_BOOKS}권)`
              : '다시 분석'
            : '취향 분석'
          : // 5권이 모이기 전에 "3/3 남음"을 보이면 지금 바로 쓸 수 있는 것처럼 읽힌다
            `취향 분석 (${analyzableBookCount}/${TASTE_ANALYSIS_MIN_BOOKS}권)`}
      {!isAnalyzing && isAnalyzePrimary && (
        <ArrowRight aria-hidden className='h-4 w-4' />
      )}
    </Button>
  ) : undefined;

  // 주인이 보는 AI 성향 이름은 상세(근거·추천)로 가는 입구다 — 예전 카드의 "자세히 ›" 자리
  const latestAnalysisId = analysisHistory[0]?.id;
  const { identity } = readerCard;
  /*
    성향 이름을 누르면 가는 곳 — 주인은 자기 분석 상세, 공식 서재(/page0127)는 방문자도 전체 분석 페이지로
    (HJ 12/5 A안). 다른 사람 서재는 설명 전문에 숨긴 책 제목이 섞일 수 있어 링크 없이 이름만.
  */
  const identityHref =
    identity?.source !== 'analysis'
      ? null
      : isOwnProfile && latestAnalysisId
        ? `/dashboard/taste-analysis/${latestAnalysisId}`
        : isOfficialUsername(username)
          ? `/${username}/taste`
          : null;
  // 배너 그림 — 이 서재 주인의 성향 그림(첫인상이면 계열 대표), 없으면 물음표 그림
  const identityImage =
    (identity && getPersonalityImage(identity.name)) ??
    PERSONALITY_TEASER_IMAGE;

  // 상단 배너 — 주인은 AI 취향 분석, 비로그인 방문자는 "나는?", 로그인한 방문자는 독서 케미(양쪽 책이 모자라면 배너 없음).
  // 아래에 따로 있던 비로그인용 "독서 케미는?" 카드와 버튼 줄의 '독서 케미' 버튼을 이 한 장으로 모았다.
  const featureBanner = isOwnProfile ? (
    <LibraryFeatureBanner
      kind='taste'
      image={identityImage}
      title={
        <>
          내 책장이 말해 주는
          <br />
          나의 독서 성향
        </>
      }
      description={toTasteBannerDescription({
        unlocked: isTasteAnalysisUnlocked,
        booksToUnlock: TASTE_ANALYSIS_MIN_BOOKS - analyzableBookCount,
        lastAnalyzedAt: analysisHistory[0]?.created_at ?? null,
        remaining: tasteAnalysisRemaining,
        bookLabel: TASTE_ANALYSIS_BOOK_LABEL,
      })}
      actions={
        <>
          {latestAnalysisId && (
            // 다시 분석이 아직이면 지금 할 수 있는 일은 결과 보기 — 이쪽이 주 버튼이 된다
            <Button
              asChild
              variant={reanalyzeLocked ? 'default' : 'outline'}
              className={reanalyzeLocked ? undefined : 'shadow-none'}
            >
              <IntentPrefetchLink
                href={`/dashboard/taste-analysis/${latestAnalysisId}`}
              >
                결과 보기
                {reanalyzeLocked && (
                  <ArrowRight aria-hidden className='h-4 w-4' />
                )}
              </IntentPrefetchLink>
            </Button>
          )}
          {analyzeButton}
        </>
      }
    />
  ) : !currentUserId || compatibilityBookCount < COMPATIBILITY_MIN_BOOKS ? (
    /*
      로그인 방문자도 케미를 못 하는 경우(책이 모자람)엔 같은 '나는?' 배너 — 예전엔 배너가 아예 없었다.
      로그인 사용자는 다 풀면 기록이 남는다(HJ 12/3, taste_test_results).
    */
    /*
      비로그인 방문자 — 케미 배너 대신 "나는?" 배너(2026-12-03 HJ).
      주인의 성향 이름을 본 사람이 자기 이름을 받으러 가는 길: 독서 성향 테스트(/taste-test, 12문항)로 보낸다.
      처음엔 홈 맛보기(책 3권 → 첫인상)였는데, 책을 몰라도 1분에 같은 16타입 이름을 받는 테스트가
      문턱이 낮다(HJ 12/3). 테스트 결과의 "내 책장 만들기"가 다시 홈 3권 고르기로 잇는다.
      예전엔 이름 아래 작은 버튼 + 오른쪽 케미 배너로 할 일이 둘이라 위쪽이 어수선했다 → 한 장으로.
      케미는 어차피 로그인부터 해야 해서 첫 방문자에겐 문턱이 높다.
    */
    <LibraryFeatureBanner
      kind='me'
      // 손님은 아직 자기 성향이 없다 — 물음표 그림 한 장
      image={PERSONALITY_TEASER_IMAGE}
      // 질문 한 줄만 — 앞에 붙던 "○○님은 '성향'."은 왼쪽에 이미 크게 있고, 길어서 질문이 묻혔다(HJ)
      title='나는 어떤 사람일까?'
      description='12문항, 1분이면 내 독서 성향이 나와요'
      actions={
        <Button asChild>
          <IntentPrefetchLink
            href={LIBRARY_TASTE_TEST_PATH}
            onClick={() =>
              trackEvent('cta_click', {
                location: 'library_taste',
                label: '나는 어떤 사람일까',
              })
            }
          >
            테스트 하기
            <ArrowRight aria-hidden className='h-4 w-4' />
          </IntentPrefetchLink>
        </Button>
      }
    />
  ) : compatibilityBookCount >= COMPATIBILITY_MIN_BOOKS ? (
    <LibraryFeatureBanner
      kind='chemistry'
      image={identityImage}
      title={
        <>
          나와 이 서재,
          <br />
          얼마나 닮았을까?
        </>
      }
      description='겹치는 책과 취향을 AI가 찾아 줘요'
      actions={
        <>
          <Button asChild>
            <IntentPrefetchLink
              href={`/${username}/compatibility`}
              onClick={() =>
                trackEvent('cta_click', {
                  location: 'library_chemi',
                  label: '독서 케미',
                })
              }
            >
              둘의 케미 보기
              <ArrowRight aria-hidden className='h-4 w-4' />
            </IntentPrefetchLink>
          </Button>
          {/* 로그인 방문자에게도 성향 테스트 입구(HJ 12/3) — 케미가 주 버튼, 테스트는 보조.
              '둘의'·'내'를 붙여 누구 얘기인지 구분(HJ 12/5). cta label 은 지표 이어지게 그대로 */}
          <Button asChild variant='outline' className='shadow-none'>
            <IntentPrefetchLink
              href={LIBRARY_TASTE_TEST_PATH}
              onClick={() =>
                trackEvent('cta_click', {
                  location: 'library_taste',
                  label: '성향 테스트',
                })
              }
            >
              내 성향 테스트
            </IntentPrefetchLink>
          </Button>
        </>
      }
    />
  ) : null;

  return (
    <>
      {/* 스카이 틴트 띠 — 공개 서재의 '전시장 입구'. 화면 끝까지 꽉 채운다(둥근 카드로 띄우지 않는다).
          왼쪽은 누구인지, 오른쪽은 어떤 독자인지 */}
      <header className={styles.band}>
        {/* 넓은 화면: 왼쪽 명함 · 오른쪽 배너. 좁은 화면: 명함 아래 배너 */}
        <div
          className={`page-width grid items-center gap-8 py-8 md:py-10 ${
            featureBanner
              ? 'lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-16 lg:py-10'
              : ''
          }`}
        >
          {/* 사진 위, 정보 아래. 한줄 소개는 사진 옆 말풍선으로 — 주인이 직접 건네는 말처럼 읽힌다 */}
          <div className='flex min-w-0 flex-col items-start gap-4'>
            <div className='flex w-full items-center gap-4'>
              {profile.photo_url ? (
                <div className='relative size-20 shrink-0 overflow-hidden rounded-full bg-muted'>
                  <Image
                    src={profile.photo_url}
                    alt={`${displayName} 프로필`}
                    fill
                    sizes='80px'
                    className='object-cover'
                    // 첫 화면에 보이니 lazy 로 미루지는 않되, preload 는 하지 않는다.
                    // 80px 사진은 LCP 후보가 아니라(제목 글자·표지가 더 크다) priority 의
                    // <link rel=preload> + 높은 우선순위가 폰트·CSS 와 대역폭만 다툰다.
                    loading='eager'
                    unoptimized={isPreOptimizedImageSrc(profile.photo_url)}
                  />
                </div>
              ) : (
                // 띠 배경이 bg-accent 라 같은 색이면 원이 사라진다 → 말풍선·버튼처럼 흰 카드 + 옅은 테두리로 띄운다
                <div className='flex size-20 shrink-0 items-center justify-center rounded-full border border-line-soft bg-card text-2xl font-bold text-primary'>
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              {profile.bio && (
                <p className='relative max-w-md break-keep rounded-2xl border border-line-soft bg-card px-4 py-3 text-sm leading-relaxed text-text-body'>
                  {/* 말풍선 꼬리 — 사진 쪽을 가리킨다 */}
                  <span
                    aria-hidden
                    className='absolute -left-1.5 top-1/2 size-3 -translate-y-1/2 rotate-45 bg-card'
                  />
                  <span className='relative flex gap-1.5'>
                    {/* 주인이 건네는 한 마디 — 따옴표 아이콘(2026-12-03 HJ) */}
                    <Quote
                      aria-hidden
                      className='mt-0.5 size-3.5 shrink-0 text-primary'
                    />
                    <span>{profile.bio}</span>
                  </span>
                </p>
              )}
            </div>

            {/* w-full — 부모가 items-start 라 폭이 내용 길이를 따라간다(긴 nowrap 줄이 생기면 폰에서 옆으로 넘친다) */}
            <div className='w-full min-w-0'>
              {/*
              독서 명함 — 주인공은 "어떤 독자인가"(성향), 이름과 숫자는 그 아래 한 줄.
              h1 은 이름 그대로 둔다: 성향은 분석할 때마다 바뀌고, 페이지 제목·검색 노출도 이름이다.
              이름은 자르지 않고 줄을 바꾼다 — truncate 였을 때 모바일에서 'stronger_khj…' 만 남고
              '님의 서재' 까지 잘렸다. 밑줄 섞인 아이디는 단어 경계가 없어 anywhere 로 꺾는다.
            */}
              {/*
                2026-12-03 HJ B안: 군더더기를 빼고 아이콘으로 읽기 쉽게.
                - "AI 독서 성향 ›" 라벨 줄을 뺐다 — 주인은 성향 이름 자체가 결과로 가는 링크(›)가 된다.
                  첫인상/AI 구분은 title·스크린리더 글로만 남긴다.
                - @아이디는 닉네임과 다를 때만(같으면 같은 글자가 두 번 보였다).
                - 숫자 줄: 책 아이콘 + 전체 완독 권수, 사람 아이콘 + 팔로워·팔로잉.
              */}
              {/* 순서: 누구의 서재 → 어떤 독자(성향) → 키워드 (2026-12-04 HJ A안) */}
              <h1
                className={
                  identity
                    ? 'mb-1.5 text-base font-bold text-text-strong [overflow-wrap:anywhere] md:text-lg'
                    : 'heading-1 [overflow-wrap:anywhere]'
                }
              >
                {displayName}님의 서재
                {profile.nickname && profile.nickname !== username && (
                  <span className='ml-2 text-sm font-normal text-text-body'>
                    @{username}
                  </span>
                )}
              </h1>
              {identity ? (
                identityHref ? (
                  <IntentPrefetchLink
                    href={identityHref}
                    title={toIdentityLabel(identity)}
                    className='heading-1 group flex w-fit items-start gap-1.5 break-keep text-balance hover:text-primary'
                  >
                    <span className='sr-only'>
                      {toIdentityLabel(identity)}:{' '}
                    </span>
                    {/* 성향 이름 앞 반짝임 — 'AI 독서 성향' 라벨 줄을 뺀 자리를 아이콘이 대신 말한다 */}
                    <Sparkles
                      aria-hidden
                      className={`mt-[0.15em] size-6 shrink-0 md:size-7 ${styles.spark}`}
                    />
                    {/* 바깥 span 은 flex 아이템(블록)이라 밑줄을 안쪽 inline span 에 둔다 — 두 줄로 꺾여도 줄마다 글자 아래에만 그어진다 */}
                    <span className='min-w-0'>
                      <span className={styles.mark}>{identity.name}</span>
                      {/* › 는 마지막 글자 바로 뒤 — 따로 두면 두 줄일 때 오른쪽 끝으로 밀려났다(HJ) */}
                      <ChevronRight
                        aria-hidden
                        className='ml-0.5 inline-block size-6 align-[-0.15em] text-primary transition-transform group-hover:translate-x-0.5'
                      />
                    </span>
                  </IntentPrefetchLink>
                ) : (
                  <p
                    className='heading-1 flex w-fit items-start gap-1.5 break-keep text-balance'
                    title={toIdentityLabel(identity)}
                  >
                    <span className='sr-only'>
                      {toIdentityLabel(identity)}:{' '}
                    </span>
                    {/* 성향 이름 앞 반짝임 — 'AI 독서 성향' 라벨 줄을 뺀 자리를 아이콘이 대신 말한다 */}
                    <Sparkles
                      aria-hidden
                      className={`mt-[0.15em] size-6 shrink-0 md:size-7 ${styles.spark}`}
                    />
                    {/* 바깥 span 은 flex 아이템(블록)이라 밑줄을 안쪽 inline span 에 둔다 — 두 줄로 꺾여도 줄마다 글자 아래에만 그어진다 */}
                    <span className='min-w-0'>
                      <span className={styles.mark}>{identity.name}</span>
                    </span>
                  </p>
                )
              ) : null}
              {/* 왜 이 이름인지 — 한 줄 요약 + 좋아하는 주제 키워드(2026-12-04 HJ). AI 분석 이름일 때만(첫인상엔 둘 다 없다).
                  요약은 책 제목 없이 쓰게 해서 방문자에게도 보인다(AI 설명 전문은 숨긴 책이 섞일 수 있어 안 보인다) */}
              {identity?.source === 'analysis' &&
                analysisHistory[0]?.headline && (
                  <p className='mt-2 text-[0.95rem] font-medium break-keep text-text-strong'>
                    “{analysisHistory[0].headline}”
                  </p>
                )}
              {identity?.source === 'analysis' && (
                <TasteEvidenceStrip
                  topics={analysisHistory[0]?.liked_topics ?? []}
                />
              )}
              {/* 주인이 공개로 둔 성향 테스트 최근 결과(HJ 12/3, 12/4 키워드 아래로) — 책으로 본 성향(위 큰 이름)과 헷갈리지 않게
                  작은 칩으로만, 누르면 그 타입 설명(/taste-test/{타입}) */}
              {publicTasteTest && (
                <div className='mt-3'>
                  <IntentPrefetchLink
                    href={`/taste-test/${publicTasteTest.slug}`}
                    className='inline-flex items-center gap-1.5 rounded-full border border-line-soft bg-card px-2.5 py-1 text-xs text-text-body hover:border-primary'
                  >
                    <ClipboardCheck
                      aria-hidden
                      className='size-3.5 text-primary'
                    />
                    {/* '테스트 결과' 글자는 뺐다(12/4 HJ) — 아이콘이 대신, 스크린리더엔 남긴다 */}
                    <span className='sr-only'>성향 테스트 결과: </span>
                    <span className='font-semibold text-text-strong'>
                      {publicTasteTest.name}
                    </span>
                  </IntentPrefetchLink>
                </div>
              )}
              <div className='mt-4 flex flex-wrap items-center gap-x-4 gap-y-2'>
                {/* 올해 완독보다 쌓아 온 전체가 서재를 더 잘 말한다(2026-12-03 HJ) — 공유 카드(OG)는 stat 규칙 그대로 */}
                {(readerCard.totalBooks ?? 0) > 0 && (
                  <span className='inline-flex items-center gap-1.5 text-sm text-text-body'>
                    <BookOpen aria-hidden className='size-4 text-primary' />
                    {/* 숫자와 '권'은 한 덩어리 — gap 안에 따로 두면 '42 권'으로 벌어진다 */}
                    <span>
                      <span className='font-medium text-text-strong'>
                        {readerCard.totalBooks}
                      </span>
                      권 완독
                    </span>
                  </span>
                )}
                {/* 숫자는 누구나, 명단(모달)은 본인만 — 남의 서재에선 숫자만 글자로 보인다.
                    API(403)·DB(follows RLS)도 같은 규칙이다 (2026-11-23) */}
                <FollowStats
                  userId={profile.id}
                  onFollowersClick={
                    isOwnProfile ? () => setFollowersModalOpen(true) : undefined
                  }
                  onFollowingClick={
                    isOwnProfile ? () => setFollowingModalOpen(true) : undefined
                  }
                  initialStats={followSnapshot?.stats}
                />
                {/* 방문자의 [팔로우]는 숫자 줄 바로 옆(HJ 12/5 A안) — 좁은 폰에선 flex-wrap 으로 버튼만 아래로 */}
                {/*
                  로그인 안 한 방문자의 팔로우는 로그인 화면으로 보낸다 — 독서 케미 링크와 같은 동작.
                  예전엔 버튼이 바로 API 를 불러서 잠깐 '언팔로우'로 뒤집혔다가 401 로 되돌아가며
                  실패 토스트가 떴다(2026-11-24 HJ). 인증이 필요한 행동은 실패 후 알리지 말고 먼저 막는다.
                */}
                {!isOwnProfile &&
                  (currentUserId ? (
                    <FollowButton
                      size='sm'
                      userId={profile.id}
                      initialIsFollowing={followSnapshot?.isFollowing}
                    />
                  ) : (
                    <Button asChild size='sm'>
                      <IntentPrefetchLink
                        href={`/login?redirect=${encodeURIComponent(`/${username}`)}`}
                      >
                        <UserPlus aria-hidden className='h-4 w-4' />
                        팔로우
                      </IntentPrefetchLink>
                    </Button>
                  ))}
              </div>

              {isOwnProfile && (
                <div className='mt-4 flex flex-wrap items-center gap-2'>
                  {isOwnProfile && (
                    <Button asChild variant='outline' className='shadow-none'>
                      <IntentPrefetchLink href='/settings'>
                        <Pencil aria-hidden className='h-4 w-4' />
                        프로필 수정
                      </IntentPrefetchLink>
                    </Button>
                  )}

                  {isOwnProfile && (
                    <Button asChild variant='outline'>
                      <IntentPrefetchLink href='/library/manage'>
                        <LibraryBig aria-hidden className='h-4 w-4' />
                        서재 관리
                      </IntentPrefetchLink>
                    </Button>
                  )}

                  {/* 공유 버튼 하나 → 시트에서 스토리 이미지 또는 링크 (인스타·카톡 구분은 휴대폰 공유 시트가 한다).
                    주인에게만 — 스토리 이미지는 "내 서재"를 자랑하는 그림이라 남의 서재에서 뜨면 어색하다.
                    책이 하나도 없으면 이미지에 그릴 것이 없다 → 시트 없이 링크만 공유한다 */}
                  {isOwnProfile &&
                    (hasShareableBooks ? (
                      <ShareSheetButton
                        location='library'
                        path={`/${username}`}
                        imagePath={`/${username}/story-image`}
                        fileName={`page0127-${username}.png`}
                        title={`${displayName}님의 서재`}
                        sheetTitle='서재 공유하기'
                      />
                    ) : (
                      <ShareButton
                        location='library'
                        path={`/${username}`}
                        title={`${displayName}님의 서재`}
                      />
                    ))}
                </div>
              )}
            </div>
          </div>
          {featureBanner}
        </div>
      </header>

      {isOwnProfile && (
        <AlertDialog
          open={isAnalyzeDialogOpen}
          onOpenChange={setIsAnalyzeDialogOpen}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>AI 독서 취향 분석</AlertDialogTitle>
              <AlertDialogDescription>
                분석에 최대 1분 정도 소요될 수 있어요. 완료될 때까지 이 화면을
                유지해주세요. 시작할까요?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>취소</AlertDialogCancel>
              <AlertDialogAction onClick={doAnalyzeTaste}>
                시작
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {isAnalyzing && (
        // 서재 위를 덮고 가운데에 케미와 같은 책장 그림을 띄운다 — 분석 중 다른 버튼을 못 누르게
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-background/80 px-4 backdrop-blur-sm'>
          <div className='w-full max-w-md'>
            <TasteAnalysisLoading progress={analysisProgress?.progress ?? 0} />
          </div>
        </div>
      )}

      {isOwnProfile && (
        <>
          <FollowListModal
            userId={profile.id}
            type='followers'
            open={followersModalOpen}
            onOpenChange={setFollowersModalOpen}
            currentUserId={currentUserId}
          />
          <FollowListModal
            userId={profile.id}
            type='following'
            open={followingModalOpen}
            onOpenChange={setFollowingModalOpen}
            currentUserId={currentUserId}
          />
        </>
      )}
    </>
  );
};
