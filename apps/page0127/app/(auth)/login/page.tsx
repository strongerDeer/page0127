import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect as navigate } from 'next/navigation';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui';

import { resolveAuthEntry } from '@/shared/lib/attribution/authEntry';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { detectInAppBrowser } from '@/shared/lib/auth/inAppBrowser';
import { getLocalTestLoginEmail } from '@/shared/lib/auth/localTestLogin';
import { loginContext } from '@/shared/lib/auth/loginContext';
import { toPostLoginPath } from '@/shared/lib/auth/onboardingRedirect';
import { isDemoLoginEnabled } from '@/shared/lib/demo/demoAccount';

import { ensureProfile } from '@/entities/profile/api/getProfile';

import { OAuthLoginButtons } from '@/features/auth/ui/OAuthLoginButtons';
import { DemoLoginButton } from '@/features/demo-account';
import { roomTrialReturnPath } from '@/features/growing-library/model/roomTrialPath';
import { restoreLoginShelf } from '@/features/shelf-preview/api/restoreLoginShelf';
import { PendingShelfNotice } from '@/features/shelf-preview/ui/PendingShelfNotice';
import { ResumeLogin } from '@/features/shelf-preview/ui/ResumeLogin';

import { LocalTestLoginButton } from './LocalTestLoginButton';

import type { Metadata } from 'next';

/**
 * 로그인 화면은 sitemap 에서 제외하고 (auth)/layout.tsx 에서 noindex 를 설정한다.
 * 직접 방문하거나 링크를 공유할 때도 페이지를 식별할 수 있도록 제목은 유지한다.
 */
export const metadata: Metadata = {
  title: '로그인 | page0127.',
  description: '구글 또는 카카오 계정으로 10초면 시작할 수 있어요.',
  alternates: { canonical: '/login' },
};

type LoginPageProps = {
  searchParams: Promise<{
    redirect?: string;
    auth_entry?: string;
    /** `redirect` 의 옛 이름 — 문장·필사·테스트·연말 응원 링크가 이 이름을 써 왔다 */
    next?: string;
    shelf?: string;
    demo?: string;
    testLogin?: string;
  }>;
};

/**
 * 로그인 페이지
 *
 * 학습 포인트: `?redirect=` 를 여기(Server Component)에서 읽어 버튼에 내린다.
 * 클라이언트에서 useSearchParams 로 읽으면 Suspense 경계가 필요해지는데,
 * 페이지가 이미 서버에서 파라미터를 받을 수 있으므로 그럴 이유가 없다.
 */
const LoginPage = async ({ searchParams }: LoginPageProps) => {
  const params = await searchParams;
  const { shelf, demo, testLogin } = params;
  // ?next= 도 받는다(2026-12-04 리뷰): 예전엔 redirect 만 읽어서 `/login?next=/sentence` 같은
  // 링크로 들어온 사람이 로그인 뒤 원래 페이지로 못 돌아갔다. 둘 다 있으면 redirect 가 먼저.
  // 어느 쪽이든 아래 toPostLoginPath·OAuth 콜백이 내부 경로만 통과시킨다(toSafeRedirect).
  const redirect = params.redirect ?? params.next;
  const context = loginContext(redirect);
  const roomTrial = roomTrialReturnPath(redirect);
  const transfer = await restoreLoginShelf(shelf);
  const user = await getCurrentUser();
  if (user) {
    const profile = await ensureProfile(
      user.id,
      user.email ?? null,
      user.user_metadata
    );
    const destination = toPostLoginPath({
      username: profile.username,
      onboardedAt: profile.onboarded_at,
      next: redirect ?? null,
    });
    if (transfer)
      return <ResumeLogin transfer={transfer} destination={destination} />;
    navigate(destination);
  }
  // 앱 안 브라우저 판정은 서버에서 한다 — 클라이언트에서 하면 안내가 늦게 튀어나와
  // 그 사이에 구글 버튼을 누를 수 있다(그리고 화면이 한 번 밀린다)
  const inAppBrowser = detectInAppBrowser((await headers()).get('user-agent'));
  const testLoginEmail = getLocalTestLoginEmail();

  return (
    // 로그인 화면은 AppShell(헤더·main) 밖이라 landmark 를 직접 둔다 (landmark-one-main)
    <main className='flex min-h-screen items-center justify-center px-4'>
      <Card className='w-full max-w-md shadow-none'>
        <CardHeader className='text-center'>
          {/*
            페이지 대표 제목 — 화면에는 안 보인다.

            눈에 보이는 큰 글자는 브랜드명(page0127.)인데, 그건 이 **페이지가 무엇인지**
            를 말하지 않는다. 스크린리더에게 "여기는 로그인" 이라고 알려 줄 h1 이 따로 필요하다.
            CardTitle 은 div 로 렌더돼 제목 계층에 잡히지 않는다.
          */}
          <h1 className='sr-only'>로그인</h1>
          <CardTitle className='heading-1 break-words'>
            {context?.title ?? 'page0127.'}
          </CardTitle>
          <CardDescription className='break-keep'>
            {context?.description ?? '어서 오세요. 책장이 기다리고 있어요.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* 홈 맛보기에서 "저장하기"를 누르고 왔다면 그 맥락을 잇는다 (없으면 안 보인다) */}
          <PendingShelfNotice transfer={transfer} />
          <OAuthLoginButtons
            next={redirect}
            inAppBrowser={inAppBrowser}
            authEntry={resolveAuthEntry(params.auth_entry, redirect)?.source}
          />
          {context && (
            <Link
              href={context.back}
              prefetch={false}
              className='mt-4 block text-center text-sm text-primary underline underline-offset-2'
            >
              {context.backLabel}
            </Link>
          )}
          {roomTrial && (
            <Link
              href={roomTrial}
              className='mt-4 block text-center text-sm text-primary underline underline-offset-2'
            >
              미리보기로 돌아가기
            </Link>
          )}
          {/*
            이력서·포트폴리오 리뷰어용 — 가입 없이 기록·통계·취향 분석을 볼 수 있다(읽기 전용).
            /demo 로 들어온 사람(?demo=1)과 체험 로그인에 실패해 돌아온 사람(?demo=failed)에게만 보인다.
          */}
          {isDemoLoginEnabled() && (demo === '1' || demo === 'failed') && (
            <div className='mt-6 border-t border-line pt-6'>
              <DemoLoginButton failed={demo === 'failed'} />
            </div>
          )}
          {/*
            로컬 전용 테스트 로그인 — 맥 미리보기(scripts/preview-prod.sh)에서만 보인다.
            폰은 소셜 로그인 콜백(127.0.0.1)에 닿지 못해서, 로그인 뒤 화면을 보려면 이게 필요하다.
            켜지는 조건은 shared/lib/auth/localTestLogin.ts (Vercel·클라우드 DB 에서는 늘 꺼짐)
          */}
          {testLoginEmail && (
            <form
              action='/api/auth/local-test'
              method='post'
              className='mt-6 space-y-2 border-t border-dashed border-line pt-6'
            >
              {/* 원래 가려던 곳 — 로그인 뒤 그리로 돌아온다(검사는 라우트의 toSafeRedirect) */}
              {redirect && (
                <input type='hidden' name='redirect' value={redirect} />
              )}
              {/* 맛보기 책장(shelf)은 넘기지 않는다 — 넘기면 "이미 로그인된 브라우저" 확인 화면이 뜬다.
                  운영 OAuth 처럼 브라우저 보관분을 PendingShelfClaimer 가 담게 둔다 */}
              <LocalTestLoginButton />
              <p className='text-center text-xs break-all text-text-subtle'>
                {testLoginEmail}
              </p>
              {testLogin === 'failed' && (
                <p
                  role='alert'
                  className='text-center text-xs text-destructive'
                >
                  로그인하지 못했어요. 로컬 DB에 이 이메일 계정이 있는지 확인해
                  주세요.
                </p>
              )}
            </form>
          )}
          {/* 약관 링크는 실제 페이지로 연결한다 (기존 href='#' 죽은 링크) */}
          <p className='mt-4 text-center text-sm text-balance break-keep text-text-subtle'>
            로그인하면{' '}
            <Link href='/terms' className='underline'>
              서비스 약관
            </Link>{' '}
            및{' '}
            <Link href='/privacy' className='underline'>
              개인정보 처리방침
            </Link>
            에 동의하는 것으로 간주됩니다.
          </p>
        </CardContent>
      </Card>
    </main>
  );
};

export default LoginPage;
