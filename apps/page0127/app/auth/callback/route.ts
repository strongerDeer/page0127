import { after, type NextRequest, NextResponse } from 'next/server';

import { createClient } from '@/shared/config/supabase/server';
import {
  LOGIN_ATTEMPT_MAX_AGE,
  LOGIN_ATTEMPT_PARAM,
  LOGIN_OUTCOME,
  LOGIN_RETURN_KEY,
  LOGIN_RETURNED,
  type LoginDestination,
  type LoginOutcome,
  loginOutcomeCookie,
} from '@/shared/lib/analytics/loginOutcome';
import {
  AUTH_ENTRY_COOKIE,
  AUTH_ENTRY_MAX_AGE,
  AUTH_ENTRY_PARAM,
  encodePendingAuthEntry,
  resolveAuthEntry,
} from '@/shared/lib/attribution/authEntry';
import { FIRST_TOUCH_COOKIE } from '@/shared/lib/attribution/firstTouch';
import { recordAuthEntry } from '@/shared/lib/attribution/recordAuthEntry';
import { recordSignupAttribution } from '@/shared/lib/attribution/recordSignupAttribution';
import { toAuthErrorReason } from '@/shared/lib/auth/authErrorReason';
import { isBannedRedirect } from '@/shared/lib/auth/isBannedRedirect';
import { toLinkFailurePath } from '@/shared/lib/auth/linkFlow';
import { loginContext } from '@/shared/lib/auth/loginContext';
import { toPostLoginPath } from '@/shared/lib/auth/onboardingRedirect';
import { toRequestOrigin } from '@/shared/lib/auth/requestOrigin';
import { toSafeRedirect } from '@/shared/lib/auth/safeRedirect';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { ensureProfile } from '@/entities/profile/api/getProfile';

import { roomTrialReturnPath } from '@/features/growing-library/model/roomTrialPath';

// invalid_request도 필수 동의 거절 등 여러 사유로 쓰일 수 있다.
const TECHNICAL_OAUTH_ERRORS = new Set([
  'invalid_client',
  'invalid_scope',
  'invalid_grant',
  'server_error',
  'temporarily_unavailable',
]);

/**
 * OAuth 콜백 라우트 (구글·카카오 공용)
 *
 * - 소셜 로그인 후 리디렉션되는 엔드포인트
 * - code를 세션으로 교환하여 인증 완료
 * - 첫 로그인이면 프로필(+username)을 먼저 만들고, 본인 서재로 리디렉션
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  // 로컬 미리보기(0.0.0.0)에서도 브라우저가 연 주소(localhost:3002)로 돌려보낸다
  const origin = toRequestOrigin(request.url, request.headers.get('host'));
  const code = searchParams.get('code');
  const providerError = searchParams.get('error');
  const next = searchParams.get('next');
  const linkFailurePath = toLinkFailurePath(next);
  const attempt = searchParams.get(LOGIN_ATTEMPT_PARAM);
  const outcomeCookie = loginOutcomeCookie(attempt);
  // Supabase의 오류 fragment가 브라우저에 의해 다음 문서로 이어지지 않게 한다.
  const redirectFailure = (destination: string | URL) =>
    NextResponse.redirect(destination.toString() + '#');
  const withOutcome = (
    response: NextResponse,
    outcome: LoginOutcome | LoginDestination
  ) => {
    const previousOutcome = request.cookies.get(outcomeCookie)?.value;
    if (
      !linkFailurePath &&
      (attempt === null
        ? Boolean(code || providerError || searchParams.has('error_code'))
        : outcomeCookie !== LOGIN_OUTCOME) &&
      (!attempt || !previousOutcome || previousOutcome === LOGIN_RETURNED)
    ) {
      if (attempt) {
        response.cookies.set(LOGIN_RETURN_KEY, attempt, {
          path: '/',
          sameSite: 'lax',
          secure: origin.startsWith('https:'),
          maxAge: 60,
        });
      }
      response.cookies.set(outcomeCookie, outcome, {
        path: '/',
        sameSite: 'lax',
        maxAge: attempt ? LOGIN_ATTEMPT_MAX_AGE : 60,
        secure: origin.startsWith('https:'),
      });
    }
    return response;
  };
  const reason = toAuthErrorReason(searchParams);
  let failure: LoginOutcome = 'login_outcome_unknown';
  if (reason === 'cancelled') failure = 'login_cancelled';
  if (
    reason === 'expired' ||
    (providerError && TECHNICAL_OAUTH_ERRORS.has(providerError))
  ) {
    failure = 'login_failed';
  }

  // 정지(ban)된 계정은 code 없이 error_code=user_banned 로 돌아온다
  // → 일반 인증 오류가 아니라 정지 안내로 보낸다
  if (isBannedRedirect(searchParams)) {
    return withOutcome(
      redirectFailure(`${origin}/auth/suspended`),
      'login_outcome_unknown'
    );
  }

  if (code) {
    failure = 'login_failed';
    const supabase = await createClient();

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      const userId = data.user.id;
      // user_metadata를 넘겨야 공급자가 준 이름·프로필 사진이 첫 프로필에 들어간다.
      // email 은 null 일 수 있다 — 카카오는 이메일 동의가 선택 항목이다.
      const profile = await ensureProfile(
        data.user.id,
        data.user.email ?? null,
        data.user.user_metadata
      );
      // 어디로 보낼지는 순수 함수가 정한다 — 온보딩 미완료면 next 보다 먼저다.
      // (next 가 외부 URL 인 경우도 그 안에서 걸러진다)
      const redirectTo = toPostLoginPath({
        username: profile.username,
        onboardedAt: profile.onboarded_at,
        next,
      });
      // 처음 들어온 길(proxy 가 심은 쿠키)을 방금 가입한 사람에게 붙인다 — 어드민 "들어온 길"
      const canClear = await recordSignupAttribution({
        userId: data.user.id,
        profileCreatedAt: profile.created_at,
        cookieValue: request.cookies.get(FIRST_TOUCH_COOKIE)?.value,
      });
      const response = NextResponse.redirect(`${origin}${redirectTo}`);
      const entry =
        isDemoUser(data.user) || linkFailurePath
          ? null
          : resolveAuthEntry(searchParams.get(AUTH_ENTRY_PARAM), next);
      if (profile.onboarded_at && profile.username) {
        if (entry)
          after(() => recordAuthEntry(userId, entry, 'existing_login'));
        if (request.cookies.has(AUTH_ENTRY_COOKIE))
          response.cookies.delete(AUTH_ENTRY_COOKIE);
      } else if (entry) {
        // 가입 완료는 온보딩이 실제로 저장된 후에만 기록한다.
        response.cookies.set(
          AUTH_ENTRY_COOKIE,
          encodePendingAuthEntry(userId, entry),
          {
            httpOnly: true,
            sameSite: 'lax',
            secure: origin.startsWith('https:'),
            path: '/',
            maxAge: AUTH_ENTRY_MAX_AGE,
          }
        );
      }
      // 로그인하면 proxy 가 더 심지 않는다 — 쓸 일이 끝난 쿠키는 지운다
      if (canClear) response.cookies.delete(FIRST_TOUCH_COOKIE);
      return isDemoUser(data.user) || profile.is_demo
        ? response
        : withOutcome(
            response,
            profile.onboarded_at && profile.username
              ? 'login_existing'
              : 'login_signup_pending'
          );
    }
  }

  // 계정 '연결'이 실패한 것이면 로그인 오류 페이지로 보내면 안 된다.
  // 사용자는 로그인이 아니라 연결을 하던 참이라 '로그인하지 못했어요' 는
  // 두 번 틀린 안내가 된다 — 하려던 일도, 원인도.
  // 시작한 자리인 설정 화면으로 돌려보내고 거기서 사정을 알린다.
  if (linkFailurePath) {
    return redirectFailure(`${origin}${linkFailurePath}`);
  }

  const roomTrial = roomTrialReturnPath(next);
  if (roomTrial) {
    const preview = new URL(roomTrial, origin);
    preview.searchParams.set('auth', 'retry');
    return withOutcome(redirectFailure(preview), failure);
  }

  // 그 밖의 실패는 사유를 실어 안내 페이지로 보낸다.
  // 사유를 버리면 사용자가 스스로 취소한 경우에도 '오류'라고 말하게 된다.
  const errorPage = new URL('/auth/auth-code-error', origin);
  errorPage.searchParams.set('reason', code ? 'unknown' : reason);
  const entry = resolveAuthEntry(searchParams.get(AUTH_ENTRY_PARAM), next);
  if (entry) {
    errorPage.searchParams.set(AUTH_ENTRY_PARAM, entry.source);
  }
  const safeNext = toSafeRedirect(next);
  if (safeNext && (entry || loginContext(safeNext)))
    errorPage.searchParams.set('next', safeNext);
  return withOutcome(redirectFailure(errorPage), failure);
}
