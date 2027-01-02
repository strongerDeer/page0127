// GA4 커스텀 이벤트 추적 유틸
// - window.gtag 를 타입 안전하게 감싼다 (GA 미로드/서버 환경이면 조용히 무시)
import { isAnalyticsOrigin } from './analyticsOrigin';
import { markClarityEvent } from './clarity';
import { isAdminDevice } from './MarkAdminDevice';

// gtag 는 GoogleAnalytics.tsx 가 전역에 심는 함수
type GtagFn = {
  (command: 'event', eventName: string, params?: Record<string, unknown>): void;
  (
    command: 'set',
    target: 'user_properties',
    params: Record<string, unknown>
  ): void;
};

// window.gtag 타입 확장 (any 대신 명시적 타입)
// - 전역 Window 확장은 선언 병합이 필요해 interface 가 필수 (type 으로 불가)
declare global {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Window {
    gtag?: GtagFn;
  }
}

/**
 * 추적할 이벤트 이름 (오타 방지용 유니온)
 *
 * 깔때기 순서로 적는다. 지금까지는 랜딩의 cta_click·signup_start 둘뿐이라
 * "들어와서 버튼을 눌렀다"까지만 알고 **그 뒤로 무엇을 했는지 몰랐다.**
 * 이 서비스의 활성화는 첫 책을 꽂고 완독을 찍는 순간인데, 그 두 지점이 계측
 * 밖에 있었다.
 *
 *   랜딩    cta_click · shelf_preview_view → shelf_preview_pick → shelf_preview_save | shelf_preview_goal
 *   로그인  login_start                     ← 맛보기 저장 뒤 로그인 화면에서 떠났는지 가른다
 *   가입    sign_up                         ← 온보딩 완료(가입 버튼 클릭은 cta_click·login_start 가 센다)
 *   첫 책   first_books_save | first_books_skip ← 가입 직후 책 고르기(맛보기 없이 가입한 사람)
 *   담기    shelf_preview_claim             ← 맛보기 보관분이 서재에 들어갔다 (book_add 는 /books/add 에서만 나간다)
 *   활성화  book_add → book_complete      ← 비어 있던 구간
 *   차별화  taste_analysis_run
 *   확산    share_click
 *   새 기능  daily_sentence_* · typing_* · year_cheer_*      ← 어드민 유입분석 '이벤트 현황'(eventTimeline.ts EVENT_GROUPS)에 함께 적는다
 *   홈 책    home_page_turn · home_book_jump · home_sound_toggle
 *   케미     chemistry_run · chemistry_notify
 *   다시 오게 push_enable · push_disable · install_guide_open · install_prompt · recap_view · badge_earn
 *   소셜     follow_add · follow_remove · like_add · comment_post · league_discover · league_nudge
 *   기록     quote_save · review_save
 *   검색     book_search · reader_search
 *
 * 개인정보: 회원 id·상대 id·글 내용·검색어는 보내지 않는다. 종류·개수·참거짓만.
 *
 * 파라미터 이름 규칙(2026-11-29~, 새로 심는 이벤트부터)
 * - "어디서 눌렀나/열었나"는 `location` 하나로 쓴다. 예전 이벤트는 from·place·source·via·on 을 섞어 썼는데,
 *   GA 맞춤 측정기준은 이름마다 따로 등록해야 하고(이벤트 범위 50칸) 어드민에서 묶어 보기도 어렵다.
 *   이미 쌓인 기록과 이어지도록 예전 이벤트의 이름은 그대로 둔다.
 * - "종류"는 `kind`, "참거짓"은 형용사·과거분사(member·edit·found), 개수는 명사(count·rows).
 * - cta_click 의 location 은 CtaLocation 에서만 고른다 — 새 곳을 더하면 어드민 이벤트 현황
 *   (admin-analytics/lib/eventTimeline.ts)의 어느 줄에 넣을지도 정해야 테스트가 통과한다.
 *
 * 2026-11-26: 정의만 있고 아무 데서도 안 보내던 signup_start·scroll_depth 를 지웠다(어드민 표에 늘 0).
 * 스크롤은 GA '향상된 측정'(scroll, 90%)이 코드 없이 센다.
 *
 * ⚠️ 이름을 바꾸면 GA4 에 쌓인 과거 데이터와 이어지지 않는다. 새 이름은 새 이벤트다.
 */
export type AnalyticsEvent =
  | 'cta_click'
  | 'home_cta_view'
  | 'book_search_failed'
  | 'book_search_empty'
  | 'book_search_select'
  | 'catalog_search'
  | 'catalog_search_failed'
  | 'catalog_search_empty'
  | 'catalog_search_select'
  /**
   * 오늘의 문장을 펼쳤다(SentenceBook). member: 회원인지, place: 'modal'(서재에서 연 창) | 'landing'(/sentence 랜딩, 11/24부터) | 'page'(11/24 이전 /sentence)
   */
  | 'daily_sentence_draw'
  /** 오늘의 문장 결과에서 문장을 복사했다(복사가 막힌 브라우저는 세지 않는다). member, place */
  | 'daily_sentence_copy'
  /**
   * 온라인 필사 — 시작 창에서 방식을 골라 들어갔다.
   * mode: 'full'(전문 이어 쓰기) | 'chapter'(장 고르기) | 'famous'(명문장), member: 회원인지.
   * 필사 이벤트는 모두 work 를 함께 보낸다: 'little-prince' | 'christmas-carol-en' | 'christmas-carol-ko'
   * (2026-12-01 — GA 맞춤 측정기준 'work'(작품)로 작품별로 나눠 본다)
   */
  | 'typing_start'
  /**
   * 한 쪽(명문장은 한 대목)을 끝까지 쳤다. mode, chapter(명문장은 없음), cpm, accuracy,
   * assisted: 자동 입력 흔적이 있었는지(랭킹 제외 대상), member.
   * ⚠️ 친 문장·닉네임은 보내지 않는다
   */
  | 'typing_page_complete'
  | 'typing_progress_restored'
  | 'typing_guest_page_saved'
  /** 결과에서 로그인해 돌아온 뒤 필사 기록 저장에 성공했다. */
  | 'typing_page_saved'
  /** 독서량 글의 기록 링크가 화면에 들어왔다. */
  | 'blog_reading_stats_record_view'
  /** 한 장을 다 썼다 — 회원은 그 장의 모든 쪽이 채워진 순간, 비회원은 장의 마지막 쪽을 끝낸 순간. chapter, member */
  | 'typing_chapter_complete'
  /** 타수 랭킹에 이름을 올렸다 — 비회원 닉네임 등록 또는 회원 순위 참여 켜기. member */
  | 'typing_rank_join'
  /**
   * 독서 성향 테스트(/taste-test) 첫 문항에 답했다 — 화면만 열고 떠난 사람과 가른다(2026-12-03).
   * location: 들어온 문(?from=, 예: 'library_taste' = 남의 서재 '나는?'), 없으면 'direct'
   */
  | 'taste_test_start'
  /** 12문항을 다 풀고 결과를 받았다. type: 결과 타입 slug, location: taste_test_start 와 같다 */
  | 'taste_test_complete'
  /** 테스트 결과가 로그인 사용자 기록에 저장됐다(다 푼 직후 또는 가입하고 돌아와서). type·location 은 위와 같다 */
  | 'taste_test_save'
  /** 연말 응원 카드(/아이디/cheer)에서 선물 리본을 풀었다. owner: 주인인지(false 면 링크를 받은 친구) */
  | 'year_cheer_open'
  /** 열린 응원 카드에서 "다시 포장하기"를 눌렀다 — 리본 풀기를 다시 보려고. owner: 주인인지. 다시 풀 때는 year_cheer_open 을 세지 않는다 */
  | 'year_cheer_rewrap'
  /** 친구가 받은 응원 카드에서 "나도 서재 만들기"를 눌렀다(비회원) */
  | 'year_cheer_signup_click'
  /**
   * 홈 "책 넘김"(HomeBook)에서 이번 방문 중 가장 깊은 쪽에 닿았다 — 더 깊이 갈 때만 한 번씩.
   * page: 닿은 쪽(0부터), total: 전체 넘김 수, via: 'turn'(직접 넘김) | 'jump'(목차·건너뛰기로 지나감)
   */
  | 'home_page_turn'
  /** 홈 책의 목차·건너뛰기를 눌렀다. to: 간 쪽, from: 'toc' | 'skip' | 'link' */
  | 'home_book_jump'
  /** 홈 책 넘김 소리를 켜거나 껐다. on */
  | 'home_sound_toggle'
  /** 독서 케미(궁합) 분석을 끝까지 받았다. rerun: 다시 분석인지 */
  | 'chemistry_run'
  /** 케미 결과를 상대에게 알렸다(기본은 나만 보기). 상대가 누군지는 보내지 않는다 */
  | 'chemistry_notify'
  /**
   * 알림 켜기를 눌렀다. place: 'prompt'(권유 카드) | 'settings'(설정),
   * result: 'ok'(켜짐) 또는 안 된 까닭(PushSupport — 'denied'·'not-configured' 등)
   */
  | 'push_enable'
  /** 설정에서 알림을 껐다 */
  | 'push_disable'
  /** 앱 설치 방법 창을 열었다(InstallGuideLink) */
  | 'install_guide_open'
  /** 브라우저 설치 창에 답했다(안드로이드·PC 크롬). outcome: 'accepted' | 'dismissed' */
  | 'install_prompt'
  /** 주간 회상 카드가 보였다(할 말이 있을 때만 그려진다). kind: 'this-week' | 'years-ago' | 'still-reading' */
  | 'recap_view'
  /** 새 배지를 받았다(배지마다 한 번). badge: 배지 종류 id, kind */
  | 'badge_earn'
  /** 팔로우했다. from: 'league'(리그에서 비교하려고) — 없으면 일반 팔로우 버튼 */
  | 'follow_add'
  /** 언팔로우했다 */
  | 'follow_remove'
  /** 좋아요를 눌렀다(취소는 세지 않는다) */
  | 'like_add'
  /** 댓글을 남겼다. on: 'book' | 'globalBook' | 'story', reply: 답글인지. 내용은 보내지 않는다 */
  | 'comment_post'
  /** 리그에서 "다른 리더와 비교하기"를 눌러 추천 리더를 열었다 */
  | 'league_discover'
  /** 리그에서 콕 찌르기를 보냈다. context: 'ahead' | 'behind' | 'tied'(보낸 사람 기준) */
  | 'league_nudge'
  /** 기억에 남는 문장을 저장했다. edit: 고쳤는지, from: 'book'(책 상세) | 'register'(담으면서) | 'paste'(한꺼번에 붙여넣기, count: 저장한 개수) */
  | 'quote_save'
  /** 한 줄 독후감을 새로 남기거나 바꿨다. edit, from: 'edit' | 'register' */
  | 'review_save'
  /** 도서 검색 결과가 왔다(첫 쪽만, 자동 검색이라 입력이 멈출 때마다). has_results. 검색어는 보내지 않는다 */
  | 'book_search'
  /** 리더 찾기에서 검색했다. 이름은 보내지 않는다 */
  | 'reader_search'
  /** 홈 맛보기 히어로를 봤다(마운트 한 번) — 맛보기 깔때기의 분모 */
  | 'shelf_preview_view'
  /** 홈 맛보기에서 책을 골랐다. source: 'picks' | 'search', count: 고른 뒤 권수 */
  | 'shelf_preview_pick'
  /** 맛보기 [책장 저장하기] — 로그인으로 간다. count: 고른 권수, source: shelf(책장 아래 버튼)·bar(모바일 하단 바) */
  | 'shelf_preview_save'
  /** 맛보기 0권 [목표 저장하기] — 로그인으로 간다. target: 목표 권수 */
  | 'shelf_preview_goal'
  /** 로그인 화면에서 소셜 로그인 버튼을 눌렀다. method: 공급자(google·kakao) */
  | 'social_auth_start'
  | 'login_existing'
  | 'login_signup_pending'
  | 'onboarding_start'
  | 'login_start'
  | 'login_success'
  | 'login_failed'
  | 'login_cancelled'
  | 'login_interrupted'
  | 'login_outcome_unknown'
  /**
   * 로그인 뒤 맛보기 보관분이 서재에 담겼다(PendingShelfClaimer).
   * added·skipped·failed: 권수, goal_set: 올해 목표를 정했는지,
   * life_book: 히어로 B 에서 찾은 인생책이 들어 있었는지,
   * asked: 바로 이어진 로그인이 아니라 "담을까요?"를 물은 뒤 담았는지
   */
  | 'shelf_preview_claim'
  /**
   * 로그인 뒤 "로그인 전에 고른 책을 담을까요?"에서 담지 않았다(공용 PC 대비 확인).
   * count: 보관분 권수, goal: 목표가 들어 있었는지
   */
  | 'shelf_preview_decline'
  /**
   * 담기 직후 "언제 읽고 어땠나요?"에 답했다(CompletedYearDialog).
   * asked: 물어본 권수, answered: 연도나 별점을 하나라도 남긴 권수(건너뛰면 0),
   * rated: 그중 별점을 남긴 권수
   */
  | 'shelf_preview_years'
  /**
   * 서재의 "별점만 남기면 취향 분석" 창에서 저장했다(QuickRatingDialog).
   * asked: 보여 준 권수, rated: 별점을 남긴 권수
   */
  | 'rating_nudge_save'
  /**
   * 가입을 끝냈다(온보딩 완료). GA4 권장 이벤트 이름이다.
   * method: 로그인 공급자(google·kakao). 보내는 곳은 SignupTracker
   */
  | 'sign_up'
  /** 가입 직후 "읽은 책 고르기"에서 골라 서재로 갔다(FirstBooksPicker). count: 고른 권수 */
  | 'first_books_save'
  /** 가입 직후 "읽은 책 고르기"를 건너뛰었다 */
  | 'first_books_skip'
  /** 책을 서재에 담았다. status 로 어떤 상태로 담았는지 함께 본다 */
  | 'book_add'
  /** 완독으로 **전환**됐다. 이미 완독인 책을 다시 저장한 것은 세지 않는다 */
  | 'book_complete'
  /**
   * 바코드로 책을 찾았다(도서 추가 화면). source: 'camera' | 'photo',
   * found: 읽은 ISBN 으로 책 정보를 찾았는지
   */
  | 'book_barcode_scan'
  /**
   * 여러 권을 한 번에 담았다. source: 'paste' | 'file'(/books/import 표·CSV) | 'search'(도서 추가 검색 결과 체크, 2026-12-11),
   * rows: 읽은 줄 수, selected: 담기로 고른 수, added·skipped·failed: 서버 결과
   */
  | 'book_import'
  /** 설정에서 내 기록을 파일로 내려받았다. format: 'csv' | 'md' */
  | 'records_export'
  /** AI 취향 분석을 실행했다 */
  | 'taste_analysis_run'
  /**
   * 공유를 마쳤다(링크 공유·복사, 이미지 저장). method: 'native' | 'copy' | 'image_download' | 'image_share',
   * 주소는 보내지 않는다. location: 어느 공유 버튼인지(ShareLocation, 2026-11-30~ — 그 전 기록엔 없다)
   */
  | 'share_click'
  /**
   * 책 달력(/book-calendar)을 열었다(2026-12-05). view: 'list' | 'calendar', kind: 칩(all·event·exhibition·day…).
   * 달 이동·칩·보기 전환은 같은 페이지 안의 이동이라 새로 세지 않는다 — 열림만 센다
   */
  | 'book_calendar_view'
  /** 공식 서재의 취향 분석 전문(/page0127/taste)을 열었다 — 방문자가 성향 이름을 눌러 들어온다(2026-12-05). member: 로그인했는지 */
  | 'official_taste_view'
  /**
   * 앱 안 알림을 눌렀다(알림 화면·종 아이콘 목록, 2026-12-05). kind: 알림 종류(NotificationType),
   * location: 'page'(알림 화면) | 'dropdown'(종 아이콘 목록). 사람 이름·글 내용은 보내지 않는다
   */
  | 'notification_click'
  /**
   * 폰·PC 푸시 알림을 눌러 앱이 열렸다(2026-12-05). 서비스워커는 gtag 를 못 쓰므로
   * sw.js 가 열 주소에 ?np=종류 를 붙이고, 열린 화면(PushOpenTracker)이 보낸 뒤 주소에서 지운다. kind: 알림 종류
   */
  | 'notification_open'
  /** 홈 화면에 설치한 앱으로 열었다(세션당 한 번). ⚠️ GoogleAnalytics 의 ga-init 이 직접 보낸다 */
  | 'app_open'
  /** 홈 화면에 설치했다(안드로이드·PC 크롬만 알려 준다). ⚠️ ga-init 이 직접 보낸다 */
  | 'app_install'
  | 'story_poll_view'
  | 'story_poll_vote';

export const STORY_BOOK_CTA_LOCATION = 'story_book_record';

/**
 * cta_click 의 location — 로그인·가입·다른 화면으로 데려가는 버튼이 놓인 곳.
 * 어드민 '이벤트 현황'은 이 값으로 줄을 나눈다(가입 유도 / 배너 / 기능 안 버튼).
 */
export const RENEWAL_LOCATIONS = [
  'home_cover_join',
  'home_cover_library',
  'home_cover_room',
  'home_cover_official',
  'home_cover_taste',
  'home_cover_open',
  'home_sentence',
  'home_about',
  'home_journal_join',
  'home_journal_next',
  'home_activities_join',
  'home_journal_taste',
  'home_story_list',
  'home_story',
  'home_official',
  'home_bingo',
  'home_wishlist_bingo',
  'home_calendar',
  'home_first_book',
  'taste_test_add',
  'desktop_discover',
  'desktop_official',
  'desktop_library',
  'desktop_add',
  'desktop_blog',
  'desktop_catalog',
  'mobile_discover',
  'mobile_official',
  'mobile_library',
  'mobile_add',
  'mobile_blog',
  'mobile_catalog',
  'own_shelf',
  'own_stats',
  'own_taste',
  'own_notes',
  'public_shelf',
  'public_stats',
  'public_recommendations',
  'own_recommendations',
] as const;
export const CTA_LOCATIONS = [
  ...RENEWAL_LOCATIONS,
  // 가입·로그인으로 데려가는 곳
  'library_bottom', // 남의 서재 맨 아래 "내 책장 만들기"
  'typing_result_login', // 어린 왕자 첫 필사 결과에서 이어 쓰기
  'blog_reading_stats_record', // 독서량 글에서 읽은 책 기록하기
  'typing_progress_login', // 필사 진행 카드 로그인
  'typing_rank_login', // 필사 랭킹 로그인
  'compatibility_guest_login', // 케미 비회원 로그인
  'sentence_join', // 오늘의 문장 결과 "가입하고 모으기"
  'in_app_notice', // 인앱 브라우저 안내 "브라우저로 열기"
  'official_library_sticky', // 공식 서재(/page0127) 비로그인 따라다니는 "나도 이런 서재 만들기"(12/5)
  // 배너
  'cover_belt', // 홈 책 표지 띠지
  'hero_banner', // 예전 홈 배너 캐러셀(지금은 안 씀, 지난 기록용)
  // 기능 안 버튼
  'library_chemi', // 남의 서재 케미 버튼
  'library_taste', // 남의 서재 성향 이름 아래 "나는 어떤 사람일까?" → 독서 성향 테스트(12/3 전엔 홈 맛보기 3권)
  'taste_test_join', // 성향 테스트 결과 "내 책장 만들기" → 가입(돌아와 결과 저장)
  'sentence_book', // 오늘의 문장 결과 → 책
  'sentence_calendar', // 오늘의 문장 결과 → 내 서재 달력
  STORY_BOOK_CTA_LOCATION, // 책 이야기 글 끝에서 책 정보로 이동
  'blog_my_record', // 책 이야기 속 내 기록
  'book_info_yes24_addon', // 책 상세 → 예스24
  'blog_yes24_addon', // 책 이야기 → 예스24
  'recap_more', // 주간 회상 카드 더 보기
  'rating_nudge', // 별점 남기기 카드
  'year_cheer_entry', // 서재 위 연말 선물 입구 카드
  // 2026-12-05: 책 달력·공식 서재 입구
  'book_event_ticket', // 책 달력 행사 줄 "예매하기" ↗
  'book_event_link', // 책 달력 행사 줄 "공식 페이지" ↗
  'book_event_poster', // 책 달력 포스터 썸네일
  'book_event_report', // 책 달력 맨 아래 "카카오톡으로 제보"
  'book_event_today_line', // /sentence 위 오늘의 책 달력 한 줄
  'story_official_library', // 책 이야기 글 끝 "이 책은 공식 서재에 꽂혀 있어요"
  'gnb_official_library', // 비로그인 메뉴 '서재'(공식 서재)
  'official_taste_cta', // 공식 서재 취향 분석 맨 아래 "나도 분석받기"
] as const;

export type CtaLocation = (typeof CTA_LOCATIONS)[number];

/**
 * share_click 의 location — 어느 공유 버튼인지(HJ 2026-11-30 M1).
 * 공유는 버튼 10곳이 한 이벤트라 그동안 "오늘의 문장 공유"만 골라 볼 수 없었다.
 * path 는 GA 맞춤 측정기준에 없어서 어드민이 못 나눈다 → 이미 등록된 location 을 같이 쓴다.
 */
export const SHARE_LOCATIONS = [
  'library', // 내 서재 헤더
  'goal', // 올해 목표 달성
  'about', // /about 회원 카드
  'book', // 책 기록(공개)
  'quote', // 간직한 문장
  'chemistry', // 독서 케미 결과
  'taste', // AI 취향 분석
  'sentence', // 오늘의 문장 결과
  'year_cheer', // 연말 응원 카드
  'typing_result', // 필사 결과 창
  'typing_page', // 필사 시작 화면(페이지 링크)
  'taste_test', // 독서 성향 테스트 결과
  'growing_room', // 서재 위 자라는 서재 카드(공개 방 주소)
] as const;

export type ShareLocation = (typeof SHARE_LOCATIONS)[number];

/**
 * Clarity 에도 같이 보내는 이벤트 — 녹화를 "이 행동을 한 방문"으로 골라 보려고.
 * (예: cta_click 은 있는데 sign_up 은 없는 녹화 = 버튼 누르고 가입 전에 떠난 사람)
 * 전부 보내면 필터 목록만 길어져서 가입·첫 책 깔때기의 갈림길만 고른다.
 */
const TASTE_ENTRIES = new Set([
  'direct',
  'toc',
  'library_taste',
  'taste_copy_top',
  'taste_share_top',
  'taste_copy',
  'taste_share',
  'taste_test_join',
  'home_cover_taste',
  'home_journal_taste',
]);

const CLARITY_EVENTS: ReadonlySet<AnalyticsEvent> = new Set<AnalyticsEvent>([
  'cta_click',
  'shelf_preview_save',
  'login_start',
  'login_success',
  'login_failed',
  'login_cancelled',
  'login_interrupted',
  'login_outcome_unknown',
  'typing_page_complete',
  'typing_page_saved',
  'typing_progress_restored',
  'typing_guest_page_saved',
  'story_poll_vote',
  'sign_up',
  'first_books_save',
  'book_add',
  'book_complete',
]);

/**
 * Clarity 녹화에 이벤트 표시를 단다. 이름만 간다(파라미터는 못 붙인다).
 * cta_click 은 어디서 눌렀는지가 중요해서 'cta_click:cover_belt' 처럼 location 을 붙인다.
 * 인증 직후에는 lazyOnload 전일 수 있어서 Clarity 초기화 큐에 먼저 넣는다.
 */
const sendClarityEvent = (
  event: AnalyticsEvent,
  params?: Record<string, unknown>
) => {
  if (!CLARITY_EVENTS.has(event)) return;
  if (!window.clarity && !process.env.NEXT_PUBLIC_CLARITY_ID) return;
  const location = params?.location;
  if (event === 'cta_click' && location === STORY_BOOK_CTA_LOCATION) return;
  const name =
    event === 'cta_click' && typeof location === 'string'
      ? `${event}:${location}`
      : event;
  markClarityEvent(name);
};

/** cta_click 은 location 을 CtaLocation 에서만 고르게 묶는다(오타·분류 안 된 새 곳 방지) */
export function trackEvent(
  event: 'cta_click',
  params: { location: CtaLocation } & Record<string, unknown>
): void;
/** share_click 도 location 을 ShareLocation 에서만 고른다 */
export function trackEvent(
  event: 'share_click',
  params: {
    location: ShareLocation;
    method: 'native' | 'copy' | 'image_download';
  }
): void;
export function trackEvent(
  event: Exclude<AnalyticsEvent, 'cta_click' | 'share_click'>,
  params?: Record<string, unknown>
): void;
export function trackEvent(
  event: AnalyticsEvent,
  params?: Record<string, unknown>
): void {
  // SSR 이면 no-op
  if (typeof window === 'undefined' || !isAnalyticsOrigin()) return;
  // 운영자 기기면 보내지 않는다 — ga-disable 은 페이지를 처음 열 때만 정해져서,
  // 같은 세션 중에 운영자로 판정된 경우(테스트 계정 로그인)를 여기서 한 번 더 막는다
  if (isAdminDevice()) return;
  sendClarityEvent(event, params);
  // 공유할 주소는 시스템 공유 창에만 쓴다. 런타임 호출도 고정 필드만 허용한다.
  if (event === 'share_click')
    params = { location: params?.location, method: params?.method };
  if (
    event === 'taste_test_start' ||
    event === 'taste_test_complete' ||
    event === 'taste_test_save'
  ) {
    const entry = params?.location;
    params = {
      location:
        typeof entry === 'string' && TASTE_ENTRIES.has(entry)
          ? entry
          : 'direct',
      ...(params?.type ? { type: params.type } : {}),
    };
  }
  // 인증 복귀 직후에는 effect가 ga-init보다 먼저 실행될 수 있다.
  // Clarity는 이미 보냈으므로 GA만 초기화 직후 한 번 전달한다.
  if (typeof window.gtag !== 'function') {
    if (
      process.env.NEXT_PUBLIC_GA_ID &&
      process.env.NODE_ENV !== 'development' &&
      typeof window.addEventListener === 'function'
    ) {
      window.addEventListener(
        'page0127:ga-ready',
        () => {
          if (isAnalyticsOrigin() && !isAdminDevice())
            window.gtag?.('event', event, params);
        },
        { once: true }
      );
    }
    return;
  }
  window.gtag('event', event, params);
}
