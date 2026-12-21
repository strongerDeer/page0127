import { COMPATIBILITY_MIN_BOOKS } from '@/entities/compatibility/model/analysisGate';
import {
  getPersonalityImage,
  PERSONALITY_TEASER_IMAGE,
} from '@/entities/taste-analysis/model/personalityImages';

/** 서버 preload와 배너가 같은 그림을 고른다. */
export function resolveLibraryFeatureBanner({
  isOwnProfile,
  isSignedIn,
  compatibilityBookCount,
  showVisitorTasteTest,
  identityName,
}: {
  isOwnProfile: boolean;
  isSignedIn: boolean;
  compatibilityBookCount: number;
  showVisitorTasteTest: boolean;
  identityName?: string;
}): { kind: 'taste' | 'me' | 'chemistry'; image: string } | null {
  const canShowChemistry = compatibilityBookCount >= COMPATIBILITY_MIN_BOOKS;
  if (
    !isOwnProfile &&
    showVisitorTasteTest &&
    (!isSignedIn || !canShowChemistry)
  ) {
    return { kind: 'me', image: PERSONALITY_TEASER_IMAGE };
  }
  if (!isOwnProfile && !canShowChemistry) return null;
  return {
    kind: isOwnProfile ? 'taste' : 'chemistry',
    image:
      (identityName && getPersonalityImage(identityName)) ||
      PERSONALITY_TEASER_IMAGE,
  };
}

/**
 * 서재 상단 배너(LibraryFeatureBanner) 주인용 설명 한 줄.
 *
 * 남은 횟수는 예전엔 분석 버튼 글자("다시 분석 (3/3 남음)")에 들어 있었다.
 * 배너에선 버튼을 짧게 두고 설명 줄로 옮긴다.
 */
type TasteBannerInput = {
  /** 5권(평가한 완독 책)이 모여 분석을 쓸 수 있는지 */
  unlocked: boolean;
  /** 5권까지 남은 권수 — unlocked 면 무시 */
  booksToUnlock: number;
  /** 가장 최근 분석 시각(ISO) — 없으면 null */
  lastAnalyzedAt: string | null;
  /** 이번 달 남은 횟수 */
  remaining: number;
  /** "평가한 완독 책" 같은 책 이름표 */
  bookLabel: string;
};

/**
 * 서버(UTC)와 브라우저(KST)가 같은 날짜를 그리도록 한국 시간으로 고정한다 —
 * 밤 9시 이후 분석은 UTC 로 하루 전이라 그대로 두면 하이드레이션 글자가 어긋난다.
 */
const monthDay = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
});

export const toTasteBannerDescription = ({
  unlocked,
  booksToUnlock,
  lastAnalyzedAt,
  remaining,
  bookLabel,
}: TasteBannerInput): string => {
  if (!unlocked) {
    return `${bookLabel}이 ${booksToUnlock}권 더 모이면 볼 수 있어요`;
  }
  const left = `이번 달 ${remaining}번 남음`;
  if (lastAnalyzedAt) {
    const d = new Date(lastAnalyzedAt);
    if (!Number.isNaN(d.getTime())) {
      return `${monthDay.format(d)} 분석 · ${left}`;
    }
  }
  return `${bookLabel}으로 독서 성향을 읽어 줘요 · ${left}`;
};

type ReanalyzeInput = {
  /** 분석 이력이 있는지 — 없으면 "다시"가 아니라 첫 분석이다 */
  hasHistory: boolean;
  /** 지난 분석 이후 새로 평가한 완독 책 권수 — 이력이 없으면 null */
  newBooksSinceLastAnalysis: number | null;
  /** 다시 분석을 여는 권수 (TASTE_REANALYZE_MIN_NEW_BOOKS) */
  minNewBooks: number;
};

/**
 * 다시 분석을 아직 못 하는지 — 버튼 모양·글자와 누른 뒤 안내가 이 한 판정을 본다.
 *
 * 못 하면 「결과 보기」가 주 버튼이 되고 「다시 분석 (2/5권)」은 한 단계 낮아진다.
 * 분석 전 「취향 분석 (3/5권)」과 같은 규칙: 누르기 전에 조건이 보인다.
 */
export const isReanalyzeLocked = ({
  hasHistory,
  newBooksSinceLastAnalysis,
  minNewBooks,
}: ReanalyzeInput): boolean =>
  hasHistory &&
  newBooksSinceLastAnalysis !== null &&
  newBooksSinceLastAnalysis < minNewBooks;

type NewBooksInput = {
  /** 지금의 "평가한 완독 책" 전체 수 (게이트와 같은 기준) */
  currentRatedCount: number;
  /** 지난 분석이 저장한 같은 기준의 전체 수 — 2026-11-29 이전 분석엔 없다 */
  shelfRatedCountAtAnalysis: number | null | undefined;
  /** 지난 분석에 들어간 책 수 — 최대 50이라 근사치로만 쓴다 */
  analyzedBooksCount: number | null;
};

/**
 * 지난 분석 뒤 새로 평가한 완독 책 수.
 *
 * 기준점은 분석이 저장해 둔 "그 시점의 전체 수"(shelf_rated_count)다. 전에는
 * analyzed_books_count(분석에 들어간 책 수, 최대 50)와 비교해서, 55권 넘는 서재는
 * 방금 분석해도 늘 "새 책 5권 이상"으로 계산돼 다시 분석이 열려 있었다(2026-11-29 HJ).
 * 그 값이 없는 옛 분석은 예전 근사를 그대로 쓴다 — 다음 분석 한 번이면 기준점이 생긴다.
 */
export const countNewBooksSinceAnalysis = ({
  currentRatedCount,
  shelfRatedCountAtAnalysis,
  analyzedBooksCount,
}: NewBooksInput): number | null => {
  const base = shelfRatedCountAtAnalysis ?? analyzedBooksCount;
  if (base === null || base === undefined) return null;
  return Math.max(0, currentRatedCount - base);
};
