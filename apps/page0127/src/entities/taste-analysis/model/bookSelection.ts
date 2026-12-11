import { groupBySeries } from '@/entities/book/model/seriesKey';

/**
 * 취향 분석에 넣을 책을 고르는 기준
 *
 * 학습 포인트:
 * - "최근 행동에 더 큰 무게"(recency weighting)를 LLM 에게 숫자 대신 **섹션**으로 전달한다
 * - 많이 읽은 사람만 영향을 받고, 책이 적은 사람은 전부 "요즘 읽은 책"에 들어가 예전과 같다
 *
 * 왜 둘로 나누나: 예전에는 최근 완독 100권을 한 목록으로 보냈다. AI 는 날짜를 모르니
 * 지난주 책과 3년 전 책을 같은 무게로 읽어서, 요즘 취향이 바뀌어도 결과가 따라오지 않았다.
 * 그렇다고 최근 책만 보내면 오래전 인생책(취향의 뿌리)이 사라진다 → 대표작만 따로 붙인다.
 */

/** "요즘 읽은 책" — 완독일 최근 순으로 이만큼 */
export const RECENT_BOOKS_FOR_ANALYSIS = 40;

/** "오래 남은 책" — 그보다 앞서 읽은 인생책·5점 중 최대 이만큼 */
export const LASTING_BOOKS_FOR_ANALYSIS = 10;

/**
 * 분석 결과에 남기는 선정 기준 이름.
 * 취향 변화 기록에서 "취향이 변한 건지, 기준이 변한 건지" 나중에 구분하려고 남긴다.
 * 이 이름이 없는 옛 분석은 "최근 완독 100권 한 목록" 기준이다.
 */
export const BOOK_SELECTION_VERSION = 'recent40-lasting10-series' as const;

/** 프롬프트에서 책이 들어가는 칸 */
export type BookPeriod = 'recent' | 'lasting';

/** preference_profile.selection 에 저장하는 값 */
export type BookSelectionMeta = {
  version: typeof BOOK_SELECTION_VERSION;
  recent_count: number;
  lasting_count: number;
  /**
   * 분석 시점의 "평가한 완독 책" 전체 수 — 서재 버튼 게이트와 같은 기준(0점 포함).
   * "다시 분석" 버튼이 지난 분석 뒤 새 책 수를 셀 때의 기준점이다.
   * 분석에 들어간 책 수(analyzed_books_count, 최대 50)와 비교하면 55권 넘는 서재는
   * 늘 "새 책 5권 이상"이 되는 버그가 있었다(2026-11-29). 2026-11-29 이전 분석에는 없다.
   */
  shelf_rated_count?: number;
};

/** 선정 후보 — 별점 1점 이상 완독 책을 완독 최근 순으로 정렬해 넘긴다(무거운 칸 없이) */
export type SelectionCandidate = {
  id: string;
  title: string;
  author: string | null;
  is_life_book: boolean;
  rating: number | null;
};

/** 고른 책 — seriesCount 가 2 이상이면 그 시리즈를 이어 읽은 권수(이 책은 대표 1권) */
export type SelectedBook = { id: string; seriesCount: number };

/** 오래 남은 책 후보 — 인생책으로 꼽았거나 5점을 준 책 */
const isLastingCandidate = (book: SelectionCandidate) =>
  book.is_life_book || book.rating === 5;

/**
 * 같은 시리즈는 한 작품으로 보고 "요즘 읽은 책"·"오래 남은 책"을 고른다.
 *
 * 왜(2026-12-11): 한 시리즈 48권이 최근 40칸을 채우면 AI가 그 사람의 다른 취향을 못 본다.
 * 그렇다고 시리즈를 빼면 "49권을 이어 읽은 몰입"이라는 신호가 사라지므로,
 * 대표 1권만 보내고 몇 권을 읽었는지를 같이 남긴다(seriesCount).
 * - 요즘: 묶음 순서(= 그 시리즈를 가장 최근에 읽은 순서)대로 recentLimit 묶음, 대표 = 가장 최근 권
 * - 오래 남은 책: 요즘 칸 밖 묶음 중 인생책·5점이 든 묶음, 대표 = 그 책
 *   (요즘 칸이 다 차지 않았으면 전부 요즘 칸에 들어갔으니 비어 있다 — 예전과 같다)
 */
export const selectBooksBySeries = (
  candidates: SelectionCandidate[],
  recentLimit: number = RECENT_BOOKS_FOR_ANALYSIS,
  lastingLimit: number = LASTING_BOOKS_FOR_ANALYSIS
): { recent: SelectedBook[]; lasting: SelectedBook[] } => {
  const groups = groupBySeries(candidates);

  const recent = groups.slice(0, recentLimit).map((group) => ({
    id: group.books[0].id,
    seriesCount: group.books.length,
  }));

  const lasting = groups
    .slice(recentLimit)
    .flatMap((group) => {
      const pick = group.books.find(isLastingCandidate);
      return pick ? [{ id: pick.id, seriesCount: group.books.length }] : [];
    })
    .slice(0, lastingLimit);

  return { recent, lasting };
};
