import { type NextRequest, NextResponse } from 'next/server';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { createClient } from '@/shared/config/supabase/server';
import {
  getLocalTestLoginEmail,
  isPrivateHost,
} from '@/shared/lib/auth/localTestLogin';

/**
 * 로컬 전용 테스트 로그인 — 맥 미리보기의 로그인 화면 「테스트 계정으로 로그인」(form POST)이 부른다.
 * 켜지는 조건과 이유는 src/shared/lib/auth/localTestLogin.ts 에 있다. 꺼져 있으면 404 다.
 *
 * 흐름은 체험 로그인(app/api/auth/demo/route.ts)과 같다:
 *   service_role 로 매직 링크 토큰을 만들고(메일 안 보냄) → 같은 서버가 바로 검증해 세션 쿠키를 심는다.
 * 로그인 뒤에는 /login 으로 보낸다 — 로그인 화면이 프로필을 챙기고 서재(또는 온보딩)로 보내 준다.
 */
export async function POST(request: NextRequest) {
  const url = new URL(request.url);
  const email = getLocalTestLoginEmail();

  // 조건이 하나라도 안 맞거나, 요청이 사설망 주소로 들어오지 않았으면 라우트가 없는 것처럼 군다
  if (!email || !isPrivateHost(url.hostname)) {
    return new NextResponse(null, { status: 404 });
  }

  // 다른 사이트가 이 폼을 대신 보내지 못하게 한다(login CSRF)
  const requestOrigin = request.headers.get('origin');
  if (requestOrigin && requestOrigin !== url.origin) {
    return new NextResponse(null, { status: 403 });
  }

  const failed = () =>
    NextResponse.redirect(`${url.origin}/login?testLogin=failed`, {
      status: 303,
    });

  const admin = createAdminClient();
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    console.error('[local-test-login] 토큰 발급 실패:', linkError?.message);
    return failed();
  }

  const supabase = await createClient();
  const { error: verifyError } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: 'magiclink',
  });
  if (verifyError) {
    console.error('[local-test-login] 세션 생성 실패:', verifyError.message);
    return failed();
  }

  // 303: POST 뒤에 GET 으로 이동(새로고침해도 폼이 다시 전송되지 않는다)
  return NextResponse.redirect(`${url.origin}/login`, { status: 303 });
}
