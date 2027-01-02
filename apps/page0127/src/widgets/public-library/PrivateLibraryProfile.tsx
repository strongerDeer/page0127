import Link from 'next/link';

import { LockKeyhole } from 'lucide-react';

import { FollowButton } from '@/features/follow/ui/FollowButton';

import type { Profile } from '@/entities/profile/types';

export const PrivateLibraryProfile = ({ profile, signedIn, requested }: {
  profile: Pick<Profile, 'id' | 'username' | 'nickname'>;
  signedIn: boolean;
  requested: boolean;
}) => (
  <main className='mx-auto max-w-[680px] px-4 py-10 sm:py-16'>
    <section className='space-y-5 rounded-2xl border border-line bg-card px-5 py-8 text-center'>
      <LockKeyhole aria-hidden className='mx-auto size-7 text-primary' />
      <div className='space-y-2'>
        <h1 className='heading-1 break-all'>{profile.nickname || profile.username}의 서재</h1>
        <p className='font-medium text-text-strong'>비공개 서재예요</p>
        <p className='text-sm text-text-subtle'>서재 주인이 승인한 팔로워만 볼 수 있어요.</p>
      </div>
      {signedIn ? (
        <FollowButton userId={profile.id} initialIsFollowing={false} privateLibrary initialRequested={requested} />
      ) : (
        <Link className='inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground'
          href={`/login?redirect=${encodeURIComponent(`/${profile.username}`)}`}>
          로그인하고 팔로우 요청
        </Link>
      )}
    </section>
  </main>
);
