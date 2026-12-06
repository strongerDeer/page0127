import Link from 'next/link';

import { Card, CardContent } from '@repo/ui';
import { BookCopy } from 'lucide-react';

import { OAuthLoginButtons } from '@/features/auth/ui/OAuthLoginButtons';

type CompatibilityGuestProps = {
  /** 케미를 볼 상대(이 서재의 주인) 이름 */
  targetName: string;
  username: string;
};

/**
 * 로그인 전 케미 안내 (2026-11-27, HJ "로그인 전 안내 화면 두기")
 *
 * 케미는 "나"와 상대의 비교라 로그인해야 볼 수 있다. 예전에는 비로그인을 곧장
 * /login 으로 보냈는데, 카톡·슬랙의 미리보기 봇도 비로그인이라 **로그인 화면의 미리보기
 * (= 홈 문구·홈 그림)** 가 나갔다. 이 화면을 두면 페이지가 200 으로 서서 미리보기가
 * "OO님과 나의 독서 케미" + 그 사람 책장 그림이 되고, 사람에게도 왜 로그인하는지 먼저 말해 준다.
 *
 * 2026-12-03 (HJ A안): "로그인하고 케미 보기" → /login 한 번 더 거치던 것을 없애고
 * 구글·카카오 버튼을 이 화면에 바로 둔다. 로그인 뒤에는 next 로 이 주소에 돌아온다.
 * 카드는 화면 세로 가운데에 둔다(위에 붙고 아래가 휑하던 것).
 *
 * 서버 컴포넌트 — 클라이언트 경계는 OAuthLoginButtons 하나다(앱 안 브라우저 판정·GA 포함).
 */
export const CompatibilityGuest = ({
  targetName,
  username,
}: CompatibilityGuestProps) => {
  const path = `/${username}/compatibility`;

  return (
    // GNB(64px) 를 뺀 높이에서 세로·가로 가운데. PageContainer 의 min-h-screen 을 쓰면
    // GNB 만큼 아래로 밀려 가운데가 아니게 된다.
    <div className='page-width flex min-h-[calc(100dvh-4rem)] items-center justify-center py-10'>
      <Card className='w-full max-w-md shadow-none'>
        <CardContent className='py-10 text-center'>
          <BookCopy
            aria-hidden
            className='mx-auto mb-4 h-9 w-9 text-text-subtle'
          />
          <h1 className='mb-2 heading-2 break-keep'>
            {targetName}님과 나의 독서 궁합
          </h1>
          <p className='mb-8 text-sm text-balance break-keep text-text-body'>
            두 사람의 책장을 나란히 놓고, 겹치는 관심사와 서로 다른 결을 찾아
            드려요. 로그인해서 두 책장의 궁합을 확인해 보세요.
          </p>

          <OAuthLoginButtons
            next={path}
            ctaLocation='compatibility_guest_login'
          />

          <p className='mt-4 text-xs text-balance break-keep text-text-subtle'>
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

          <Link
            href={`/${username}`}
            className='mt-6 inline-block text-sm text-text-subtle underline-offset-4 hover:underline'
          >
            {targetName}님 책장 먼저 구경하기
          </Link>
        </CardContent>
      </Card>
    </div>
  );
};
