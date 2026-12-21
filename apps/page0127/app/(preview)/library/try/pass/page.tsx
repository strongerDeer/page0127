import { notFound } from 'next/navigation';

import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import { createRoomTrialPass } from '@/features/growing-library/api/roomTrialPass';

export const metadata = { robots: { index: false, follow: false } };

export default async function RoomTrialPassPage() {
  await assertAdmin();
  const pass = createRoomTrialPass();
  if (!pass) notFound();

  return (
    <main className='mx-auto max-w-lg space-y-4 p-6'>
      <h1 className='text-xl font-semibold'>가입 전 서재 테스트</h1>
      <p>
        관리자 계정으로 로그인한 창에서만 열 수 있어요. 링크는 20분간 유효합니다.
      </p>
      <a
        className='underline'
        href={`/library/try/start#${pass}`}
        referrerPolicy='no-referrer'
      >
        테스트 창 열기
      </a>
    </main>
  );
}
