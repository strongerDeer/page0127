'use client';

import { useRouter } from 'next/navigation';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';

import { prepareResume } from '../model/guestProgress';
import { resumeHref } from '../model/typingResume';

export const ProgressLoginLink = ({
  workId,
  path,
}: {
  workId: string;
  path: string;
}) => {
  const router = useRouter();
  return (
    <CtaLink
      location='typing_progress_login'
      href={resumeHref(path, 'continue')}
      prefetch={false}
      onNavigate={(event) => {
        const item = prepareResume(workId);
        if (!item) return;
        event.preventDefault();
        router.push(resumeHref(path, item.mode, item.nextKey));
      }}
      className='mt-3 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:bg-primary/90'
    >
      로그인하고 이어 쓰기
    </CtaLink>
  );
};
