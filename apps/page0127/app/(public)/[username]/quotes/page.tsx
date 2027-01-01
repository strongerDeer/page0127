import { notFound, redirect } from 'next/navigation';

import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { coverPageRobots } from '@/shared/lib/seo/coverImageRobots';

import { getProfileByUsername } from '@/entities/profile/api/getProfileByUsername';

import type { Metadata } from 'next';

type PageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
};

// 나만 보는 페이지 — 검색에 걸릴 이유가 없다
export const metadata: Metadata = {
  title: '문장 노트 | page0127.',
  robots: coverPageRobots({ index: false, follow: false }),
};

const QuotesPage = async ({ params, searchParams }: PageProps) => {
  const [{ username }, { tab }] = await Promise.all([params, searchParams]);

  const [profile, user] = await Promise.all([
    getProfileByUsername(username),
    getCurrentUser(),
  ]);

  if (!profile) notFound();
  if (user?.id !== profile.id) redirect(`/${username}`);

  redirect(
    '/' +
      username +
      '?section=notes' +
      (tab === 'daily' ? '&tab=daily' : '') +
      '#library-tabs'
  );
};
export default QuotesPage;
