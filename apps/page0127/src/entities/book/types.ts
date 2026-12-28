import type { SpineProfile } from './model/spinePresentation';

/**
 * 도서 공급자 타입 re-export
 *
 * 학습 포인트:
 * - FSD에서 entities는 shared를 import 가능
 * - 외부 API 타입은 shared에 정의하고, entities에서 re-export
 * - 타입 중복 방지
 *
 * `ProviderBook` 은 공급자(알라딘/YES24)와 무관한 도서 표현이다. 화면은 이것만
 * 알면 되고, 공급자 교체는 `shared/api/book-provider` 안에서 끝난다.
 */
export type {
  ProviderBook,
  ProviderSearchResult,
} from '@/shared/api/book-provider';

/**
 * 도서 독서 상태
 */
export type BookStatus = 'want_to_read' | 'reading' | 'completed';

/**
 * 도서 평가 점수 — 인생책(전에는 10)은 is_life_book 컬럼으로 분리됐다
 */
export type BookRating = 0 | 1 | 2 | 3 | 4 | 5;

/**
 * Supabase books 테이블 타입
 */
export type Book = {
  /** 직접 등록한 책의 공용 카탈로그 검수 상태 */
  catalog_review_status?: 'pending' | 'approved' | 'needs_changes' | 'rejected';
  requested_public?: boolean;
  id: string;
  user_id: string;

  // 알라딘 API 데이터
  isbn: string;
  title: string;
  /** 부제. 알라딘에서 온 기존 책은 null 이다(제목에 합쳐져 있다) */
  sub_title: string | null;
  /** 도서정보 출처 공급자. 출처 표기(약관 의무)에 쓴다. 백필 전 행은 null */
  source: string | null;
  /** 공급자 상품번호. 상품 상세페이지 링크를 만드는 데 쓴다 */
  provider_item_id: string | null;
  /** 공용 카탈로그에서 ISBN으로 연결한 시리즈 정보. */
  catalog_series?: {
    series_name: string;
    series_publisher: string;
    series_volume: number | null;
    series_provider_id: number | null;
    title?: string;
    author?: string | null;
  } | null;
  /** 책등 두께(mm). 책등 이미지가 없는 책의 폭을 실물 비례로 그린다. 모르면 null */
  thickness_mm: number | null;
  /** 서재 조회 시에만 붙이는 표시용 높이. books 테이블의 열이 아니다. */
  shelf_height_mm?: number;
  /** 같은 판형의 시리즈에서 계산한 표시 전용 두께. 저장하지 않는다. */
  shelf_series_thickness_mm?: number;
  /** 일반 서재에서 이미지를 받기 전에 알 수 있는 앞표지의 가로 ÷ 세로. */
  shelf_cover_aspect?: number;
  /** 공개 책장 표시 전용. 저장된 사진이나 실측 두께를 바꾸지 않는다. */
  shelf_spine?: SpineProfile;
  /** 사진이 없는 제목형 책등에 쓸 공개 표지 대표색. */
  shelf_spine_color?: string;
  author: string | null;
  publisher: string | null;
  cover_image: string | null;
  spine_image: string | null; // 책등 이미지 (책장 UI용)
  description: string | null;
  pub_date: string | null;
  category: string | null;
  page_count: number | null;

  // AI 분석용 추가 데이터
  toc: string | null; // 목차 (Table of Contents)

  // 독서 상태
  status: BookStatus;
  read_count: number; // 재독 횟수 (1: 첫 독서, 2: 2회독...)

  // 날짜 정보
  start_date: string | null;
  completed_date: string | null;
  /** 완독 연도만 아는 경우. 날짜를 알면 null — model/completedWhen.ts 참고 */
  completed_year: number | null;

  // 평가
  rating: BookRating | null;
  /** 인생책 여부. 전에는 rating=10 이라는 매직값이었다 */
  is_life_book: boolean;

  // 사용자 입력
  one_line_review: string | null;
  /**
   * 나만의 메모 — DB 에서는 books 가 아니라 주인만 읽는 book_memos 에 있다.
   * books.personal_memo 컬럼은 저장 창구일 뿐 늘 NULL 이다(트리거가 옮긴다).
   * 읽을 때는 BOOK_WITH_MEMO_SELECT 로 조회하고 withPersonalMemo 로 펼친다.
   */
  personal_memo: string | null;
  tags: string[] | null;

  // 공개 설정
  is_public: boolean;
  /**
   * 방문자 화면에만 있는 "북커버 씌운 비공개 책"(DB 컬럼 아님).
   * 제목·표지·id 가 가려져 있어 상세로 이동하지 않는다 — model/maskPrivateBook.ts
   */
  is_masked?: boolean;

  // 메타 정보
  created_at: string;
  updated_at: string;
};

/**
 * Global Book (공용 도서 데이터)
 */
export type GlobalBook = {
  id: string;
  isbn: string;
  title: string;
  sub_title: string | null;
  /** 도서정보 출처 공급자. 출처 표기(약관 의무)에 쓴다. 백필 전 행은 null */
  source: string | null;
  /** 공급자 상품번호. 상품 상세페이지 링크를 만드는 데 쓴다 */
  provider_item_id: string | null;
  author: string | null;
  publisher: string | null;
  cover_image: string | null;
  description: string | null;
  pub_date: string | null;
  category: string | null;
  spine_image: string | null;
  created_at: string;
  /** page0127. 에디터 노트(어드민만 씀, 300자 이내). 책 상세에 리더 기록과 따로 보인다 */
  editor_note?: string | null;
  editor_note_updated_at?: string | null;
  /** 서점(YES24 상세) 쪽수 — 비면 책 상세는 리더 기록 최빈값으로 대신한다(2026-12-04) */
  page_count?: number | null;
};

/**
 * 도서 랭킹 데이터
 *
 * 순위 변동 필드는 book_ranking_snapshots(전일 스냅샷)와 대조해 서버가 계산한다.
 * 스냅샷이 아직 하루도 쌓이지 않았다면 has_history=false —
 * 이때는 UI가 아무 뱃지도 그리지 않는다. (없는 이력을 NEW로 칠하면 거짓말이 된다)
 */
export type BookRanking = {
  isbn: string;
  count: number;
  book_info: GlobalBook;
  /** 현재 순위 (1부터) */
  rank?: number;
  /** 양수면 상승(▲), 음수면 하락(▼), 0이면 유지(-). 신규·이력없음이면 null */
  rank_delta?: number | null;
  /** 직전 스냅샷에 없던 책 */
  is_new?: boolean;
  /** 비교할 과거 스냅샷이 존재하는가 */
  has_history?: boolean;
};

/**
 * 도서 등록/수정 시 사용하는 타입
 */
export type BookInput = {
  /** 직접 등록 검수에 사용할 출처 */
  source_url?: string | null;
  /** Optional series information submitted with a direct registration. */
  series_name?: string | null;
  series_volume?: number | null;
  // 알라딘 API 데이터
  isbn: string;
  title: string;
  sub_title?: string | null;
  source?: string | null;
  provider_item_id?: string | null;
  thickness_mm?: number | null;
  author?: string;
  publisher?: string;
  cover_image?: string;
  spine_image?: string | null; // 책등 이미지 (책장 UI용) — null로 명시적으로 지울 수 있다
  description?: string;
  pub_date?: string;
  category?: string;
  page_count?: number;

  // AI 분석용 추가 데이터
  toc?: string;

  // 독서 상태
  status: BookStatus;
  read_count?: number; // 재독 횟수 (기본값 1)

  // 날짜 정보
  start_date?: string | null;
  // 수정에서 "날짜 ↔ 연도만 ↔ 모름"을 바꾸면 반대쪽 값을 null 로 지워야 한다
  completed_date?: string | null;
  completed_year?: number | null;

  // 평가
  rating?: BookRating;
  is_life_book?: boolean;

  // 사용자 입력
  one_line_review?: string;
  personal_memo?: string;
  tags?: string[];

  // 공개 설정
  is_public?: boolean;
};

export type BookCompletionNotes = Pick<BookInput, 'rating' | 'one_line_review'>;

/**
 * 통계 타입 re-export
 */
export type { BookStats } from './types/stats';
