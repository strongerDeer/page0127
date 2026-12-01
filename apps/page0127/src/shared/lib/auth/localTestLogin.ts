/**
 * 로컬 전용 테스트 로그인 — 맥 미리보기(scripts/preview-prod.sh)에서 폰으로 로그인 화면을 보려고 만든다.
 *
 * 왜 필요한가 (2026-12-01):
 *   구글·카카오 로그인은 콜백 주소가 127.0.0.1 로만 등록돼 있다. 같은 와이파이의 폰은
 *   맥을 192.168.x.x 로 부르므로 소셜 로그인이 끝까지 가지 못한다(구글은 사설 IP 콜백 등록도 안 된다).
 *   그래서 서재·기록처럼 로그인 뒤 화면을 폰 실기기로 보려면 배포가 필요했다.
 *   체험 계정 로그인(/api/auth/demo)과 같은 방식으로, 서버가 매직 링크 토큰을 만들고 바로 검증해
 *   지정한 계정으로 세션을 만든다.
 *
 * 로그인을 건너뛰는 기능이라 **켜지는 조건을 전부 만족해야만** 켜진다(하나라도 아니면 꺼짐):
 *   1. LOCAL_TEST_LOGIN=1     — preview-prod.sh 가 실행할 때만 넣는다. 어떤 .env 에도 두지 않는다
 *   2. VERCEL 이 없다          — Vercel 빌드·함수에는 늘 VERCEL=1 이 있다
 *   3. Supabase 주소가 내 컴퓨터·사설망 — 클라우드(dev·운영) DB 계정으로는 절대 못 들어간다
 *   4. 운영 Supabase 주소와 다르다 — PRODUCTION_SUPABASE_URL 이 있으면 한 번 더 비교한다
 *   5. 로그인할 이메일이 정해져 있다(LOCAL_TEST_LOGIN_EMAIL)
 *   라우트는 여기에 더해 "요청이 사설망 주소로 들어왔는지"도 본다.
 */

type Env = Record<string, string | undefined>;

/** 내 컴퓨터(127.0.0.1·localhost)나 집·회사 와이파이 같은 사설망 주소인가 */
export const isPrivateHost = (hostname: string): boolean => {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]')
    return true;
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return (
    a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)
  );
};

const hostOf = (url: string | undefined): string | null => {
  if (!url) return null;
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
};

/**
 * 테스트 로그인이 켜져 있으면 로그인할 이메일을, 아니면 null 을 준다.
 * env 를 인자로 받는 건 테스트에서 조건을 하나씩 바꿔 보려고다.
 */
export const getLocalTestLoginEmail = (
  env: Env = process.env
): string | null => {
  if (env.LOCAL_TEST_LOGIN !== '1') return null;
  if (env.VERCEL) return null;

  const supabaseHost = hostOf(env.NEXT_PUBLIC_SUPABASE_URL);
  if (!supabaseHost || !isPrivateHost(supabaseHost)) return null;

  const productionHost = hostOf(env.PRODUCTION_SUPABASE_URL);
  if (productionHost && productionHost === supabaseHost) return null;

  const email = env.LOCAL_TEST_LOGIN_EMAIL?.trim().toLowerCase();
  return email || null;
};
