import type { Book } from '@/entities/book';
import type { MainCategory } from '@/shared/lib/categoryMapper';

/**
 * 독서 자서전의 두 재료
 *
 * - AutobiographyFacts: 코드가 센 숫자(장부). 화면의 숫자 칩·막대는 전부 여기서 나온다
 * - AutobiographyContent: AI 가 그 숫자를 보고 쓴 글. 숫자는 들어 있지 않거나, 들어 있어도 화면이 쓰지 않는다
 *
 * 둘을 나눈 이유(방법 A, 2026-11-29 HJ 결정): LLM 은 숫자 세기에 약해서 "55권"을 "60권"으로 쓰는 식의
 * 그럴듯한 오류(환각)를 낸다. 정확해야 하는 건 코드가, 표현은 AI 가 맡는다.
 */

/** 자서전 계산에 필요한 책 칸만 — DB 에서 이 칸만 읽는다 */
export type AutobiographyBook = Pick<
  Book,
  | 'id'
  | 'isbn'
  | 'title'
  | 'author'
  | 'category'
  | 'rating'
  | 'is_life_book'
  | 'completed_date'
  | 'completed_year'
  | 'one_line_review'
  | 'cover_image'
  | 'provider_item_id'
  | 'created_at'
>;

/** 장부 속 책 한 권 — AI 는 key(B1, B2…)로만 책을 고른다 */
export type FactBook = {
  key: string;
  id: string;
  title: string;
  author: string | null;
  year: number;
  /** 완독 날짜를 알면 'MM.DD', 연도만 알면 null */
  monthDay: string | null;
  category: MainCategory;
  /** 1~5. 평가 안 함·미평가는 null */
  rating: number | null;
  isLifeBook: boolean;
  /** 몇 회독인지(1부터). 같은 책의 앞선 완독 기록 수 + 1 */
  readingNumber: number;
  review: string | null;
  coverImage: string | null;
  providerItemId: string | null;
};

export type CategoryShare = {
  category: MainCategory;
  count: number;
  /** 그해 완독 중 비율 0~100 정수 */
  share: number;
};

/** 한 해 = 한 장 */
export type YearFacts = {
  year: number;
  count: number;
  /** 별점을 남긴 책 수(평가 안 함 제외) */
  ratedCount: number;
  /** 별점 남긴 책 중 5점 비율 0~100 정수. 별점이 하나도 없으면 null */
  fiveShare: number | null;
  /** 평균 별점(소수 1자리). 별점이 없으면 null */
  averageRating: number | null;
  lifeBookCount: number;
  reviewCount: number;
  rereadCount: number;
  /** 완독 날짜를 아는 책만 센 "책을 끝낸 달" 수 (0~12) */
  activeMonths: number;
  /** 많은 순, 기타 포함 */
  categories: CategoryShare[];
  /** 그해 인생책·5점 책 key (완독 순) */
  highlightKeys: string[];
};

/** 같은 책을 다시 읽은 기록 — 별점이 어떻게 움직였나 */
export type RereadArc = {
  title: string;
  author: string | null;
  readings: { key: string; year: number; rating: number | null }[];
};

/** 같은 작가를 여러 권 읽은 기록 */
export type AuthorArc = {
  author: string;
  books: { key: string; title: string; year: number; rating: number | null }[];
};

export type AutobiographyFacts = {
  /** 계산 규칙이 바뀌면 올린다 — 옛 자서전과 구분 */
  version: 1;
  fromYear: number;
  toYear: number;
  totalCount: number;
  /** 언제 읽었는지 몰라 장에 넣지 못한 완독 수 */
  undatedCount: number;
  years: YearFacts[];
  rereads: RereadArc[];
  authors: AuthorArc[];
  /** 완독 순(오래된 것부터). key 는 이 순서로 붙는다 */
  books: FactBook[];
};

/** AI 가 쓴 장 하나 */
export type AutobiographyChapter = {
  year: number;
  title: string;
  paragraphs: string[];
  /** 전환점 책 key — 장부에 없는 key 는 저장 전에 버린다 */
  turningPointKey: string | null;
  turningPointNote: string | null;
};

export type AutobiographyContent = {
  title: string;
  lead: string;
  chapters: AutobiographyChapter[];
  /** 작가 흐름 한 줄씩 — authors 순서와 같은 이름 */
  authorNotes: { author: string; note: string }[];
  closing: string;
};

/** DB 한 행 */
export type ReadingAutobiography = {
  id: string;
  user_id: string;
  edition_year: number;
  facts: AutobiographyFacts;
  content: AutobiographyContent;
  books_count: number;
  analysis_model: string;
  cost_in_cents: number | null;
  created_at: string;
};
