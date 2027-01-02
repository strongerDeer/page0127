/**
 * 사용자 프로필 타입 정의
 *
 * 학습 포인트:
 * - Supabase profiles 테이블과 매핑
 * - reading_goal은 JSONB 타입으로 저장
 */

/**
 * 연간 독서 목표
 */
export type ReadingGoal = {
  /** 목표 연도 */
  year: number;

  /** 목표 권수 */
  target: number;
};

/**
 * 사용자 프로필
 */
export type Profile = {
  /** 사용자 ID (auth.users.id와 동일) */
  id: string;

  /** 사용자 고유 ID (공개 서재 URL용, 예: abc, abc1, abc2) */
  username: string | null;

  /**
   * 아이디를 바꾼 시각. null 이면 가입 시 자동 발급된 상태(변경 기회 1회 남음).
   * 값을 채우는 것은 DB 트리거다 — 클라이언트가 보낸 값은 채택되지 않는다.
   */
  username_changed_at: string | null;

  /**
   * 첫 로그인 온보딩을 마친 시각. null 이면 미완료 — 로그인 후 온보딩으로 보낸다.
   * username_changed_at 과 마찬가지로 **서버 소유 컬럼**이다(트리거가 지킨다).
   */
  onboarded_at: string | null;

  /**
   * 리뷰어용 공용 체험 계정인가. 서버 소유 컬럼(사용자가 못 바꾼다, 20261121000100).
   * 체험 계정의 서재는 체험 계정 본인에게만 열린다 — getProfileByUsername 참고.
   */
  is_demo?: boolean;

  /**
   * 서재를 검색엔진에 노출하는가 (기본 true, 20261123000200).
   * false 면 서재·하위 페이지에 noindex, sitemap 제외. 링크로 보는 건 그대로다.
   * 판정은 isSearchIndexable() 로 — 값이 없을 때(옛 캐시·목 데이터)도 기본값을 따른다.
   */
  search_indexable?: boolean;

  /** 닉네임 */
  nickname: string | null;

  /** 한줄 소개 */
  bio: string | null;

  /** 프로필 이미지 URL */
  photo_url: string | null;

  /** 연간 독서 목표 */
  reading_goal: ReadingGoal | null;
  library_is_private?: boolean;

  /** 생성일 */
  created_at: string;

  /** 수정일 */
  updated_at: string;
};

/**
 * 프로필 업데이트 DTO
 */
export type UpdateProfileDto = {
  username?: string;
  nickname?: string;
  bio?: string;
  photo_url?: string | null;
  reading_goal?: ReadingGoal;
};
