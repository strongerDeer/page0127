'use client';

import { useRef, useState } from 'react';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  isPreOptimizedImageSrc,
} from '@repo/ui';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  LibraryBig,
  Loader2,
  Palette,
  Quote,
  Settings,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';

import { toastApiError } from '@/shared/api/demoReadOnly';
import { USAGE_LIMIT_EXCEEDED_MESSAGE } from '@/shared/lib/aiUsageMessages';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import {
  TASTE_ANALYSIS_BOOK_LABEL,
  TASTE_ANALYSIS_MIN_BOOKS,
  TASTE_REANALYZE_MIN_NEW_BOOKS,
} from '@/entities/taste-analysis/model/analysisGate';

import { FollowButton } from '@/features/follow/ui/FollowButton';
import { FollowStats } from '@/features/follow/ui/FollowStats';
import { MY_ROOM_PATH } from '@/features/growing-library/model/roomPath';
import { coachTarget } from '@/features/onboarding/model/coachTips';
import { ReadingGoalForm } from '@/features/profile/ui/ReadingGoalDialog';
import { toLockedAnalysisMessage } from '@/features/rating-nudge/model/ratingNudge';

import { LibraryFeatureBanner } from './LibraryFeatureBanner';
import {
  isReanalyzeLocked,
  resolveLibraryFeatureBanner,
  toTasteBannerDescription,
} from './model/featureBanner';
import { type ReaderCard } from './model/readerCard';
import { TasteEvidenceStrip } from './TasteEvidenceStrip';

import type { LibraryTaste } from './model/libraryTaste';
import type { FollowSnapshot } from '@/entities/follow';
import type { RatingNudge } from '@/features/rating-nudge/model/ratingNudge';
import type { AnalysisProgress } from '@/shared/api/postAnalysisStream';
import type { ReactNode } from 'react';

import styles from './PublicLibraryHeader.module.css';

const TasteAnalysisDialog = dynamic(() =>
  import('./TasteAnalysisDialog').then((m) => m.TasteAnalysisDialog)
);
const FollowListModal = dynamic(() =>
  import('@/features/follow/ui/FollowListModal').then((m) => m.FollowListModal)
);
const TasteAnalysisLoading = dynamic(
  () =>
    import('@/features/taste-analysis/ui/TasteAnalysisLoading').then(
      (m) => m.TasteAnalysisLoading
    ),
  { loading: () => <p role='status'>취향을 분석하고 있어요…</p> }
);

/** 서재 '나는?' 버튼 → 독서 성향 테스트. from 은 GA taste_test_start 의 location 이 된다 */
const LIBRARY_TASTE_TEST_PATH = '/taste-test?from=library_taste';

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
  /** 최신 분석의 공개용 요약과 현재 공개된 완독 책 */
  taste: LibraryTaste | null;
  tasteTestBadge?: ReactNode;
  showVisitorTasteTest: boolean;
  /** 이번 달 취향분석 남은 횟수 (0~3) — 방문자는 항상 0 */
  tasteAnalysisRemaining: number;
  /** 별점만 남기면 취향 분석이 열리는 책이 있을 때 — 소유자 전용, 없으면 null */
  ratingNudge: RatingNudge | null;
  /** 독서 명함 — 성향 이름(주인공)과 숫자 한 줄. 공유 카드(OG)와 같은 규칙 */
  readerCard: ReaderCard;
  /** 서버가 함께 읽은 팔로우 숫자·여부 — null 이면 브라우저가 불러온다 */
  followSnapshot: FollowSnapshot | null;
  goalSettings?: Omit<React.ComponentProps<typeof ReadingGoalForm>, 'onClose'>;
};

export const PublicLibraryHeader = ({
  profile,
  username,
  isOwnProfile,
  compatibilityBookCount,
  currentUserId,
  taste,
  tasteTestBadge,
  showVisitorTasteTest,
  readerCard,
  followSnapshot,
  goalSettings,
}: PublicLibraryHeaderProps) => {
  const [followersModalOpen, setFollowersModalOpen] = useState(false);
  const [followingModalOpen, setFollowingModalOpen] = useState(false);
  const displayName = profile.nickname || username;
  const { identity } = readerCard;
  const banner = resolveLibraryFeatureBanner({
    isOwnProfile,
    isSignedIn: Boolean(currentUserId),
    compatibilityBookCount,
    showVisitorTasteTest,
    identityName: identity?.name,
  });

  const featureBanner =
    banner?.kind === 'me' ? (
      /*
      케미를 할 수 없는 로그인 방문자에게는 본인 테스트를 완료하기 전까지만 '나는?' 배너를 보인다.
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
        image={banner.image}
        // 질문 한 줄만 — 앞에 붙던 "○○님은 '성향'."은 왼쪽에 이미 크게 있고, 길어서 질문이 묻혔다(HJ)
        title='나는 어떤 사람일까?'
        description='12문항, 1분이면 내 독서 성향이 나와요'
        actions={
          <Button asChild size='sm'>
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
    ) : banner?.kind === 'chemistry' ? (
      <LibraryFeatureBanner
        kind='chemistry'
        image={banner.image}
        title='나와 이 서재, 얼마나 닮았을까?'
        description='겹치는 책과 취향을 AI가 찾아 줘요'
        actions={
          <>
            <Button asChild size='sm'>
              <IntentPrefetchLink
                href={`/${username}/compatibility`}
                onClick={() =>
                  trackEvent('cta_click', {
                    location: 'library_chemi',
                    label: '독서 케미',
                  })
                }
              >
                둘의 궁합 보기
                <ArrowRight aria-hidden className='h-4 w-4' />
              </IntentPrefetchLink>
            </Button>
            {/* 로그인 방문자에게도 성향 테스트 입구(HJ 12/3) — 케미가 주 버튼, 테스트는 보조.
              '둘의'·'내'를 붙여 누구 얘기인지 구분(HJ 12/5). cta label 은 지표 이어지게 그대로 */}
            <Button asChild size='sm' variant='outline' className='shadow-none'>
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

  const settingsTitle = useRef<HTMLHeadingElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const settings = isOwnProfile && (
    <Dialog
      open={settingsOpen}
      onOpenChange={(next) => {
        if (next) setEditingGoal(false);
        setSettingsOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <button
          type='button'
          aria-label='서재 설정'
          className='grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-text-body hover:bg-accent hover:text-primary'
        >
          <Settings aria-hidden size={20} />
        </button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          settingsTitle.current?.focus();
        }}
        className='max-h-[88dvh] overflow-y-auto rounded-2xl border-line-soft bg-card p-5 sm:max-w-md'
      >
        {editingGoal && goalSettings ? (
          <ReadingGoalForm
            {...goalSettings}
            onClose={() => setSettingsOpen(false)}
          />
        ) : (
          <>
            <DialogTitle
              ref={settingsTitle}
              tabIndex={-1}
              className='text-lg font-bold outline-none'
            >
              내 서재 관리
            </DialogTitle>
            <nav aria-label='서재 관리' className='divide-y divide-line-soft'>
              {[
                {
                  label: '책장 관리',
                  icon: LibraryBig,
                  href: '/library/manage',
                },
                {
                  label: '서재 꾸미기',
                  icon: Palette,
                  href: `${MY_ROOM_PATH}?decor=1`,
                },
                {
                  label: '독서 목표',
                  icon: Trophy,
                  run: goalSettings ? () => setEditingGoal(true) : undefined,
                },
                { label: '프로필 설정', icon: Settings, href: '/settings' },
              ].map(({ label, icon: Icon, href, run }) => {
                if (!href && !run) return null;
                const content = (
                  <>
                    <Icon size={19} aria-hidden className='text-primary' />
                    {label}
                    <ChevronRight
                      size={16}
                      aria-hidden
                      className='ml-auto text-text-subtle'
                    />
                  </>
                );
                const row =
                  'flex w-full items-center gap-3 py-4 text-sm font-semibold text-text-strong hover:text-primary';
                return href ? (
                  <DialogClose asChild key={label}>
                    <IntentPrefetchLink href={href} className={row}>
                      {content}
                    </IntentPrefetchLink>
                  </DialogClose>
                ) : (
                  <button
                    key={label}
                    type='button'
                    onClick={run}
                    className={row}
                  >
                    {content}
                  </button>
                );
              })}
            </nav>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
  return (
    <>
      <header className={styles.band}>
        <div className='px-5 pb-4 md:px-7 md:pb-5'>
          {/* 사진 위, 정보 아래. 한줄 소개는 사진 옆 말풍선으로 — 주인이 직접 건네는 말처럼 읽힌다 */}
          <div className={styles.layout}>
            <div className={styles.greeting}>
              {profile.photo_url ? (
                <div className='relative size-[68px] shrink-0 overflow-hidden rounded-[1.25rem] border-4 border-card bg-muted md:size-21'>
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
                <div className='flex size-[68px] shrink-0 items-center justify-center rounded-[1.25rem] md:size-21 border border-line-soft bg-card text-2xl font-bold text-primary'>
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              {profile.bio && (
                <p className={styles.bubble}>
                  {/* 말풍선 꼬리 — 사진 쪽을 가리킨다 */}
                  <span aria-hidden className={styles.tail} />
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
            <div className='min-w-0'>
              <div className='flex items-center justify-between gap-3'>
                <h1 className='heading-1 [overflow-wrap:anywhere]'>
                  {displayName}의 서재
                  {profile.nickname && profile.nickname !== username && (
                    <span className='ml-2 text-sm font-normal text-text-body'>
                      @{username}
                    </span>
                  )}
                </h1>
                {settings}
              </div>
              {tasteTestBadge}
              <TasteEvidenceStrip identity={identity} taste={taste} />
              <div className='mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 md:gap-x-4'>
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
            </div>
            {featureBanner}
          </div>
        </div>
      </header>

      {isOwnProfile && (followersModalOpen || followingModalOpen) && (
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

export const TasteControls = ({
  analyzableBookCount,
  newBooksSinceLastAnalysis,
  taste,
  tasteAnalysisRemaining,
  ratingNudge,
}: Pick<
  PublicLibraryHeaderProps,
  | 'analyzableBookCount'
  | 'newBooksSinceLastAnalysis'
  | 'taste'
  | 'tasteAnalysisRemaining'
  | 'ratingNudge'
>) => {
  const router = useRouter();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  // 서버 스트림이 알려 주는 단계·전체 진행률 — 분석 중 화면의 막대와 문구
  const [analysisProgress, setAnalysisProgress] =
    useState<AnalysisProgress | null>(null);
  const [isAnalyzeDialogOpen, setIsAnalyzeDialogOpen] = useState(false);

  const isTasteAnalysisUnlocked =
    analyzableBookCount >= TASTE_ANALYSIS_MIN_BOOKS;
  // 다시 분석까지 새 책이 모자라면 버튼부터 낮춰 보인다 — 눌러야 거절을 알게 하지 않는다
  const reanalyzeLocked = isReanalyzeLocked({
    hasHistory: Boolean(taste),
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
      const { postAnalysisStream } =
        await import('@/shared/api/postAnalysisStream');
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
      document.getElementById('library-tabs')?.scrollIntoView();
    } catch (error) {
      toastApiError(error, '취향 분석 중 오류가 발생했어요.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const analyzeButton = (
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
            Boolean(taste)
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
  );

  const goal = taste ? TASTE_REANALYZE_MIN_NEW_BOOKS : TASTE_ANALYSIS_MIN_BOOKS;
  const count = taste ? newBooksSinceLastAnalysis : analyzableBookCount;
  return (
    <>
      <section
        className='space-y-3 py-4 text-sm text-text-body'
        aria-label='취향 분석 진행 상황'
      >
        {count !== null && (
          <div>
            <div className='mb-2 flex justify-between font-medium'>
              {taste ? '지난 분석 이후 평가한 완독 책' : '평가한 완독 책'}
              <strong className='text-primary'>
                {Math.min(count, goal)} / {goal}권
              </strong>
            </div>
            <div className='flex gap-1' aria-hidden>
              {Array.from({ length: goal }, (_, i) => (
                <span
                  key={i}
                  className={
                    'h-1.5 flex-1 rounded-full ' +
                    (i < count ? 'bg-primary' : 'bg-muted')
                  }
                />
              ))}
            </div>
          </div>
        )}
        <div className='grid'>{analyzeButton}</div>
        <p className='text-center text-xs text-text-subtle'>
          {toTasteBannerDescription({
            unlocked: isTasteAnalysisUnlocked,
            booksToUnlock: TASTE_ANALYSIS_MIN_BOOKS - analyzableBookCount,
            lastAnalyzedAt: taste?.createdAt ?? null,
            remaining: tasteAnalysisRemaining,
            bookLabel: TASTE_ANALYSIS_BOOK_LABEL,
          })}
        </p>
      </section>
      <TasteAnalysisDialog
        open={isAnalyzeDialogOpen}
        onOpenChange={setIsAnalyzeDialogOpen}
        onConfirm={doAnalyzeTaste}
      />

      {isAnalyzing && (
        // 서재 위를 덮고 가운데에 케미와 같은 책장 그림을 띄운다 — 분석 중 다른 버튼을 못 누르게
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-background/80 px-4 backdrop-blur-sm'>
          <div className='w-full max-w-md'>
            <TasteAnalysisLoading progress={analysisProgress?.progress ?? 0} />
          </div>
        </div>
      )}
    </>
  );
};
