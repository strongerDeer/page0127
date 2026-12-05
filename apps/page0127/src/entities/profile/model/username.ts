/**
 * 아이디(username) 규칙 — 화면과 서버가 같은 판단을 하도록 한 곳에 모은다.
 *
 * ⚠️ 이 파일은 DB 제약의 **거울**이다. 진짜 계약은
 *    `supabase/migrations/20260805000000_username_change_policy.sql` 에 있고,
 *    여기 규칙은 "저장하기 전에 친절하게 알려 주기" 위한 것이다.
 *    한쪽만 고치면 사용자는 통과했다고 생각한 값에서 DB 에러를 본다.
 *    → 규칙을 바꾸려면 **반드시 마이그레이션과 함께** 바꾼다.
 */

/** 아이디 최소 길이 (DB CHECK 과 동일) */
export const USERNAME_MIN_LENGTH = 3;
/** 아이디 최대 길이 (DB CHECK 과 동일) */
export const USERNAME_MAX_LENGTH = 20;

/** 허용 문자: 영소문자·숫자·언더스코어. 대문자를 막아 /Hong 과 /hong 혼란을 없앤다 */
const USERNAME_PATTERN = /^[a-z0-9_]+$/;

/**
 * 공개 서재 주소로 쓸 수 없는 값.
 *
 * Next.js 는 정적 경로를 동적 경로보다 먼저 매칭하므로, username 이 'about' 인
 * 사용자가 생기면 그 사람의 서재는 영원히 열리지 않는다.
 * `is_reserved_username()` (마이그레이션)과 같은 목록을 유지한다.
 *
 * 🧪 reservedRoutes.test.ts 가 CI 에서 두 가지를 확인한다.
 *    1) app/ 최상위 경로·public/ 폴더가 이 목록에 전부 있는가
 *    2) 이 목록과 가장 최근 마이그레이션의 is_reserved_username() 이 같은가
 *    → 라우트를 추가하면 여기 한 줄 + 새 마이그레이션을 함께 올린다.
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  // 실제 라우트 (app/ 최상위 세그먼트)
  'admin',
  'api',
  'auth',
  'login',
  'logout',
  'settings',
  'books',
  'dashboard',
  'feed',
  'notifications',
  'search',
  'about',
  'contact',
  'privacy',
  'terms',
  'updates',
  'onboarding',
  'library',
  'icons',
  'demo',
  'sentence',
  'typing',
  // public/ 폴더 — /[username]/... 하위 주소와 겹칠 수 있다
  'badges',
  'brand',
  'images',
  'illustrations',
  // Next.js 파일 규칙이 만드는 최상위 경로
  'sitemap',
  'sitemap.xml',
  'robots',
  'robots.txt',
  'opengraph-image',
  'icon',
  'favicon',
  'favicon.ico',
  '_next',
  'static',
  'public',
  'well-known',
  'manifest',
  'offline',
  // 아직 없지만 만들면 충돌하는 것들
  'help',
  'support',
  'blog',
  'pricing',
  'signup',
  'register',
  'me',
  'new',
  'edit',
  'delete',
  'account',
  'profile',
  'user',
  'users',
  'home',
  'explore',
  'null',
  'undefined',
  // 공식 서재(/page0127). 사용자는 못 쓰고, DB 트리거가 운영자(SQL 편집기·service_role)만
  // 붙이게 허용한다 → 20261205040000_official_username_page0127.sql
  'page0127',
]);

/** 검증 실패 사유 — UI 가 문구를 고르고, 테스트가 이 값으로 단언한다 */
export type UsernameIssue =
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'invalid_chars'
  | 'reserved';

export type UsernameCheck =
  | { ok: true; value: string }
  | { ok: false; issue: UsernameIssue; message: string };

const MESSAGES: Record<UsernameIssue, string> = {
  empty: '아이디를 입력해 주세요.',
  too_short: `아이디는 ${USERNAME_MIN_LENGTH}자 이상이어야 해요.`,
  too_long: `아이디는 ${USERNAME_MAX_LENGTH}자 이하여야 해요.`,
  invalid_chars: '영문 소문자, 숫자, 밑줄(_)만 쓸 수 있어요.',
  // ⚠️ **왜 막혔는지는 말하지 않는다.**
  //    "서비스가 쓰고 있다"고 알려 주면 RESERVED_USERNAMES 가 곧 라우트 지도가 된다 —
  //    아이디를 하나씩 넣어 보는 것만으로 admin·api 같은 경로의 존재를 확인할 수 있다.
  //    사용자가 할 일("다른 걸 고른다")은 그대로 전해지므로 잃는 것도 없다.
  reserved: '쓸 수 없는 아이디예요. 다른 아이디를 골라 주세요.',
};

/**
 * 입력을 저장 가능한 형태로 다듬는다 (공백 제거 + 소문자).
 *
 * 사용자가 대문자로 쳤다고 거절하기보다 조용히 낮춰 준다 —
 * 대문자 금지는 우리 사정이지 사용자의 실수가 아니다.
 */
export const normalizeUsername = (input: string): string =>
  input.trim().toLowerCase();

/**
 * 아이디가 규칙에 맞는지 본다. **중복은 보지 않는다** (DB 를 봐야 알 수 있다).
 *
 * @param input 사용자가 친 값 (다듬기 전 원본을 그대로 넘겨도 된다)
 */
export const validateUsername = (input: string): UsernameCheck => {
  const value = normalizeUsername(input);

  if (value.length === 0) {
    return { ok: false, issue: 'empty', message: MESSAGES.empty };
  }
  if (value.length < USERNAME_MIN_LENGTH) {
    return { ok: false, issue: 'too_short', message: MESSAGES.too_short };
  }
  if (value.length > USERNAME_MAX_LENGTH) {
    return { ok: false, issue: 'too_long', message: MESSAGES.too_long };
  }
  // 길이를 먼저 보는 이유: 'ab!' 처럼 둘 다 틀렸을 때 더 고치기 쉬운 쪽을 알려 준다
  if (!USERNAME_PATTERN.test(value)) {
    return {
      ok: false,
      issue: 'invalid_chars',
      message: MESSAGES.invalid_chars,
    };
  }
  if (RESERVED_USERNAMES.has(value)) {
    return { ok: false, issue: 'reserved', message: MESSAGES.reserved };
  }

  return { ok: true, value };
};

/** 아무것도 못 건졌을 때 쓰는 씨앗. 뒤에 무작위 접미사가 붙는다 */
export const USERNAME_FALLBACK_SEED = 'reader';

/** 문자열에서 아이디로 쓸 수 있는 글자만 남긴다 */
const toUsernameCandidate = (source: string): string =>
  source
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, USERNAME_MAX_LENGTH);

/**
 * 가입 시 아이디 후보를 만든다.
 *
 * 이메일에서만 뽑던 것을 넓혔다. 카카오는 **이메일을 주지 않을 수 있어서**
 * (동의 항목이 선택이다) 이메일만 보면 이메일 없는 가입자가 통째로 막힌다.
 *
 *   1순위 이메일 로컬파트  — 구글, 이메일에 동의한 카카오
 *   2순위 공급자가 준 닉네임 — 이메일 없는 카카오
 *   3순위 'reader'         — 한글 닉네임처럼 ASCII 가 안 남는 경우
 *
 * 예전 구현의 결함 셋도 그대로 막는다.
 * 1. `한글@naver.com` 처럼 ASCII 가 없으면 **빈 문자열**이 나와 로그인 후
 *    `/${''}` = `/` 로 튕겼다.
 * 2. 2자 이하(`ab@`)가 통과해 길이 규칙을 깼다.
 * 3. `admin@` 이면 예약어와 충돌했다.
 *
 * @returns 형식·예약어 규칙을 통과하는 후보 (중복 여부는 호출한 쪽이 확인한다)
 */
export const generateUsernameSeed = (source: {
  email?: string | null;
  nickname?: string | null;
}): string => {
  const candidates = [
    source.email?.split('@')[0],
    source.nickname,
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const candidate = toUsernameCandidate(raw);
    // 규칙을 통과하지 못하는 후보는 버리고 다음 순위로 넘어간다
    if (validateUsername(candidate).ok) return candidate;
  }

  return USERNAME_FALLBACK_SEED;
};
