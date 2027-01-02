import { notFound } from 'next/navigation';

import { PUBLIC_HOME_WINDOW_MS } from '@/shared/lib/cache/publicRenderPaths';
import { coverPageRobots } from '@/shared/lib/seo/coverImageRobots';

import { renderHomeScreen } from '@/widgets/home/ui/HomeScreen';

import type { Metadata } from 'next';

export const dynamic = 'force-static';
export const revalidate = 120;
export const generateStaticParams = () => [];

export const metadata: Metadata = {
  alternates: { canonical: '/', languages: { 'ko-KR': '/' } },
  robots: coverPageRobots(),
};

export default async function PublicHome({
  params,
}: {
  params: Promise<{ window: string }>;
}) {
  const { window } = await params;
  if (!/^\d{1,12}$/.test(window)) notFound();
  const windowEndsAt = (Number(window) + 1) * PUBLIC_HOME_WINDOW_MS;

  return renderHomeScreen({
    member: null,
    memberId: null,
    profileUnavailable: false,
    demo: false,
    guestRenderUntil: windowEndsAt,
  });
}
