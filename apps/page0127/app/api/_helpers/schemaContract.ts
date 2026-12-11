/**
 * 앱 코드가 "있다고 가정하는" 스키마 목록.
 *
 * 왜 필요한가 (2026-07-29 사고):
 * 트랙 F 코드는 배포됐는데 운영 DB에 마이그레이션이 안 올라가서, `books.is_life_book`
 * 을 읽는 조회가 전부 42703(column does not exist)으로 죽었다. **그런데 모든 페이지가
 * HTTP 200 이었다** — 앱이 조회 실패를 삼키고 렌더를 계속하기 때문이다.
 * `/api/health` 도 `profiles` 만 봤으니 정상으로 떴다.
 *
 * "DB에 닿는가" 와 "배포된 코드가 기대하는 스키마가 거기 있는가" 는 다른 질문이다.
 * 이 파일이 두 번째 질문을 담당한다.
 *
 * ⚠️ 마이그레이션으로 컬럼을 추가하고 그 컬럼을 코드가 읽기 시작하면 여기에 한 줄 넣는다.
 *    넣지 않으면 같은 사고가 조용히 반복된다.
 */

/** 한 줄이 하나의 "이 컬럼이 없으면 그 화면은 죽는다" 를 뜻한다. */
export type SchemaProbe = {
  table: string;
  /** 존재를 확인할 컬럼들. select 로 한 번에 확인한다 */
  columns: string[];
  /** 이게 없으면 무엇이 깨지는지 — 실패 로그에 그대로 나간다 */
  breaks: string;
};

export const SCHEMA_CONTRACT: SchemaProbe[] = [
  {
    table: 'books',
    // provider_item_id — 중복 등록 판정이 isbn 과 함께 본다(books/route.ts).
    //   없으면 같은 책이 쌍둥이 행으로 갈라진다(2026-09-29 실제 3권).
    // thickness_mm — 책등을 실물 두께 비례로 그린다(spineWidth.ts).
    columns: [
      'is_life_book',
      'rating',
      'is_public',
      'read_count',
      'provider_item_id',
      'source',
      'thickness_mm',
    ],
    breaks: '책장·완독 목록·공개 서재 — 2026-07-29 사고가 난 자리 · 중복 등록 판정 · 책등 두께',
  },
  {
    table: 'profiles',
    // username_changed_at — 설정 화면이 "아이디 변경 기회가 남았는가"를 이 값으로 판단한다.
    // NULL 이면 아직 안 바꾼 것. 컬럼이 없으면 설정 화면이 죽는다.
    // onboarded_at — (protected) 레이아웃이 온보딩으로 보낼지 이 값으로 정한다.
    columns: ['username', 'nickname', 'username_changed_at', 'onboarded_at'],
    breaks: '로그인 후 모든 화면 (사용자 식별·온보딩 분기) · 설정의 아이디 변경',
  },
  {
    table: 'user_daily_visits',
    // visit_date 다 — visited_on 이 아니다. 마이그레이션을 열어 확인했다.
    // 컬럼명을 기억으로 적으면 이 검사 자체가 오탐을 낸다(실제로 한 번 냈다).
    columns: ['visit_date', 'first_visit_at'],
    breaks: '재방문 계측 적재 (트랙 D-1)',
  },
  {
    table: 'book_comments',
    // is_hidden 이 없으면 SELECT 정책의 필터가 사라진 것 — 가려 둔 댓글이 다시 보인다.
    // 조용히 되살아나는 종류의 사고라 여기서 잡는다.
    columns: ['is_hidden'],
    breaks: '댓글 숨김 — 없으면 가려 둔 댓글이 다시 노출된다',
  },
  {
    table: 'reports',
    columns: ['reporter_id', 'comment_id', 'story_comment_id', 'status'],
    breaks: '신고 접수와 어드민 신고 처리 화면',
  },
  {
    table: 'story_comments',
    columns: ['story_id', 'parent_comment_id', 'is_hidden'],
    breaks: '책 이야기(/blog) 댓글',
  },
  {
    table: 'story_likes',
    columns: ['story_id', 'user_id'],
    breaks: '책 이야기(/blog) 좋아요',
  },
  {
    table: 'library_guestbook_entries',
    columns: [
      'id',
      'room_owner_id',
      'author_id',
      'body',
      'created_at',
      'is_public',
      'window_slot',
      'board_placed_at',
    ],
    breaks: '자라는 서재 방명록 — 공개 범위와 최근 쪽지 보드',
  },
  {
    table: 'library_guestbook_unread',
    columns: ['entry_id', 'room_owner_id'],
    breaks: '자라는 서재 방명록 — 새 쪽지 수와 읽음 처리',
  },
  {
    table: 'taste_analyses',
    // cost_in_cents 가 없으면 전역 예산 계산이 0 이 되어 **킬스위치가 통째로 열린다.**
    // 막히는 게 아니라 안 막히는 쪽으로 고장나므로 청구서로 돌아온다.
    columns: ['cost_in_cents'],
    breaks: 'AI 전역 예산 차단 — 없으면 한도 없이 유료 호출이 나간다',
  },
  {
    table: 'hero_slides',
    // audience 가 없으면 대상 필터가 통째로 사라져 비로그인용 배너("지금
    // 가입하세요")가 로그인 사용자에게도 뜬다 — 화면은 안 깨지고 문구만
    // 거짓말이 되는, 조용한 종류의 고장이다.
    // belt_art_url(2026-11-27)은 HERO_SLIDE_COLUMNS 가 읽는다 — 없으면 배너 조회가
    // 통째로 실패해 띠지가 기본 문구로 떨어진다.
    columns: ['audience', 'starts_at', 'ends_at', 'click_count', 'belt_art_url'],
    breaks: '랜딩 히어로 배너 — 대상·기간 필터·클릭 집계·띠지 배경 그림',
  },
  {
    table: 'hero_slide_events',
    columns: ['slide_id', 'action', 'changes', 'created_at'],
    breaks: '어드민 배너 수정 기록',
  },
];

/** PostgREST 가 "컬럼 없음" 으로 주는 코드. 다른 실패와 구분해야 원인이 드러난다. */
export const UNDEFINED_COLUMN = '42703';
/** 테이블 자체가 없을 때 (Postgres 가 그대로 올려보내는 경우) */
export const UNDEFINED_TABLE = '42P01';
/**
 * 테이블이 없을 때 PostgREST 가 실제로 주는 코드.
 *
 * 42P01 만 보면 **테이블이 통째로 사라져도 검사가 통과한다.** PostgREST 는 요청을
 * Postgres 로 보내기 전에 자기 스키마 캐시에서 테이블을 찾는데, 거기 없으면
 * 쿼리를 아예 실행하지 않고 PGRST205 (+ HTTP 404) 로 끊는다. 그래서 42P01 은
 * 오지 않는다.
 *
 * 실제로 겪었다: 2026-07-29 개발 DB 에 user_daily_visits 가 통째로 없었는데
 * 이 검사는 books 컬럼 하나만 잡고 그 테이블은 정상으로 취급했다.
 */
export const UNDEFINED_TABLE_POSTGREST = 'PGRST205';

/** 스키마 이상으로 볼 코드들 — 연결 끊김·일시 오류와 구분한다. */
const SCHEMA_ERROR_CODES = new Set<string>([
  UNDEFINED_COLUMN,
  UNDEFINED_TABLE,
  UNDEFINED_TABLE_POSTGREST,
]);

export type ProbeFailure = {
  table: string;
  code: string | null;
  message: string;
  breaks: string;
};

/**
 * 스키마 계약을 확인한다. 조회 결과(행)는 보지 않는다 — **에러 코드만** 본다.
 * RLS 로 막혀 0건이 와도 컬럼이 있으면 에러가 없으므로 통과한다.
 */
export async function checkSchemaContract(
  query: (table: string, columns: string[]) => Promise<{ code?: string; message?: string } | null>
): Promise<ProbeFailure[]> {
  const failures: ProbeFailure[] = [];

  for (const probe of SCHEMA_CONTRACT) {
    const error = await query(probe.table, probe.columns);
    if (!error) continue;

    // 스키마 이상(컬럼·테이블 없음)만 계약 위반으로 본다.
    // 연결 끊김이나 일시적 오류는 database 체크가 따로 잡는다.
    const code = error.code ?? null;
    if (code !== null && SCHEMA_ERROR_CODES.has(code)) {
      failures.push({
        table: probe.table,
        code,
        message: error.message ?? '',
        breaks: probe.breaks,
      });
    }
  }

  return failures;
}
