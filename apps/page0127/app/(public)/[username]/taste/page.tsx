import { notFound } from 'next/navigation';

import { TrackView } from '@/shared/lib/analytics/TrackView';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';

import { getProfile } from '@/entities/profile/api/getProfile';
import { getProfileByUsername } from '@/entities/profile/api/getProfileByUsername';
import { toDisplayName } from '@/entities/profile/model/displayName';
import { isOfficialUsername } from '@/entities/profile/model/officialLibrary';
import { libraryRobots } from '@/entities/profile/model/searchIndexable';
import { getOfficialTasteAnalysis } from '@/entities/taste-analysis/api/getOfficialTasteAnalysis';

import { TasteAnalysisResult } from '@/features/taste-analysis/ui/TasteAnalysisResult';

import type { Metadata } from 'next';

type PageProps = {
  params: Promise<{ username: string }>;
};

/**
 * 공식 서재의 취향 분석 전문 (/page0127/taste) — 누구나 읽는다(2026-12-05 HJ A안).
 *
 * 다른 서재는 이 주소가 404 다. 다른 사람 분석엔 숨긴 책 제목이 섞일 수 있어서
 * 방문자에겐 성향 이름·한 줄 요약·주제만 보여 주고(서재 머리), 전문은 본인만 본다.
 * 공식 계정만 운영자가 관리하므로 예외로 연다 → getOfficialTasteAnalysis 가 아이디를 한 번 더 확인한다.
 *
 * 분석할 때마다 바뀌고 로그인 여부로 맨 아래 버튼 주소가 달라서 요청마다 그린다.
 */
const loadOfficial = async (username: string) => {
  if (!isOfficialUsername(username)) return null;
  const profile = await getProfileByUsername(username);
  if (!profile) return null;
  const analysis = await getOfficialTasteAnalysis(profile);
  return analysis ? { profile, analysis } : null;
};

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { username } = await params;
  const loaded = await loadOfficial(username);
  if (!loaded) notFound();
  const { profile, analysis } = loaded;
  const name = toDisplayName(profile);
  const title = `${name} 서재의 독서 성향: ${analysis.personality_type} | page0127.`;
  const shareTitle = `${name} 서재의 독서 성향 · ${analysis.personality_type}`;
  const description = `${name} 서재에 꽂힌 완독 책 ${analysis.analyzed_books_count}권을 AI가 읽고 정리한 독서 성향이에요. 자주 고른 주제와 문체, 근거가 된 책, 다음에 읽을 책 추천까지 한 페이지에서 볼 수 있어요.`;
  return {
    title,
    description,
    alternates: { canonical: `/${username}/taste` },
    // openGraph 를 적으면 상위 [username] 그림이 지워진다 → 서재 그림을 직접 단다
    openGraph: {
      title: shareTitle,
      description,
      type: 'profile',
      images: [`/${username}/opengraph-image`],
    },
    twitter: { card: 'summary_large_image', title: shareTitle, description },
    ...libraryRobots(profile),
  };
};

const OfficialTastePage = async ({ params }: PageProps) => {
  const { username } = await params;
  const loaded = await loadOfficial(username);
  if (!loaded) notFound();
  const { profile, analysis } = loaded;

  // "나도 분석받기" 가는 곳 — 로그인했으면 내 서재(분석 버튼이 있는 곳), 아니면 로그인(가입) 화면으로 바로(HJ 12/5: 홈 인생책 고르기를 거치지 않게)
  const user = await getCurrentUser();
  const me = user ? await getProfile(user.id) : null;
  const ctaHref = me?.username ? `/${me.username}` : '/login';

  return (
    <>
      <TrackView
        event='official_taste_view'
        params={{ member: Boolean(user) }}
      />
      <TasteAnalysisResult
        analysis={analysis}
        username={username}
        visitorOf={{ displayName: toDisplayName(profile), ctaHref }}
      />
    </>
  );
};

export default OfficialTastePage;
