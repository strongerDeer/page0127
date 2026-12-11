import { Suspense } from 'react';

import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';

import { getStrictCurrentUser } from '@/shared/lib/auth/getCurrentUser';

import { getProfile } from '@/entities/profile/api/getProfile';

import { getRoomTrialPick } from '@/features/growing-library/api/getRoomTrialPick';
import { canAccessGrowingLibrary } from '@/features/growing-library/api/roomAccess';
import {
  readRoomTrialPass,
  ROOM_TRIAL_COOKIE,
} from '@/features/growing-library/api/roomTrialPass';
import { seoulYear } from '@/features/growing-library/model/shareCard';
import { RoomBookTrial } from '@/features/growing-library/ui/RoomBookTrial';
import { SignupTracker } from '@/features/onboarding/ui/SignupTracker';

import type { Metadata } from 'next';

type Props = {
  searchParams: Promise<{
    book?: string;
    from?: string;
    save?: string;
    auth?: string;
  }>;
};

export const metadata: Metadata = {
  title: '자라는 서재 미리보기 | page0127.',
  robots: { index: false, follow: false },
};

export default async function RoomTrialPage({ searchParams }: Props) {
  const { book, from, save, auth } = await searchParams;
  const user = await getStrictCurrentUser();
  if (user) {
    if (!(await canAccessGrowingLibrary(user))) notFound();
  } else if (
    !readRoomTrialPass((await cookies()).get(ROOM_TRIAL_COOKIE)?.value)
  ) {
    notFound();
  }
  const pick = await getRoomTrialPick(book);
  const profile = user ? await getProfile(user.id) : null;
  return (
    <>
      <Suspense fallback={null}>
        <SignupTracker />
      </Suspense>
      <RoomBookTrial
        initialPick={pick}
        isbn={typeof book === 'string' ? book : null}
        animatePick={from === 'story'}
        isReadyToSave={Boolean(profile?.username && profile.onboarded_at)}
        saveIntent={typeof save === 'string' ? save : null}
        authFailed={auth === 'retry'}
        year={seoulYear(new Date())}
      />
    </>
  );
}
