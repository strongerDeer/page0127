import { notFound, redirect } from 'next/navigation';

import { createClient } from '@/shared/config/supabase/server';
import { buildShareMetadata } from '@/shared/lib/seo/shareMetadata';

import { getProfile } from '@/entities/profile/api/getProfile';
import { getProfileByUsername } from '@/entities/profile/api/getProfileByUsername';
import { toDisplayName } from '@/entities/profile/model/displayName';

import { getPublishedRoomAppearance } from '@/features/growing-library/api/getPublishedRoomAppearance';
import { getRoomSnapshot } from '@/features/growing-library/api/getRoomSnapshot';
import { canViewGrowingLibrary } from '@/features/growing-library/api/roomAccess';
import { cityWindowPlace } from '@/features/growing-library/config/backgrounds';
import { MY_ROOM_PATH, publicRoomPath } from '@/features/growing-library/model/roomPath';
import { roomShareImage } from '@/features/growing-library/model/roomPreviewCard';

import { RoomScreen } from '../../_room/RoomScreen';

import type { Metadata } from 'next';

type Props = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ window?: string | string[] }>;
};

/**
 * 남의 자라는 서재 — 공개 주소, 비로그인도 구경한다(2026-12-24 HJ).
 *
 * 왜 /library/room?u= 가 아니라 새 경로인가: 로그인 규칙을 "경로"로만 나누면
 * 미들웨어가 쿼리스트링을 볼 필요가 없고, 실수로 내 방(꾸미기·결산)이 열릴 일이 없다.
 * 주인이 자기 공개 주소로 오면 내 방으로 보낸다(꾸미기·결산은 그쪽에만 있다).
 */
const PublicRoomPage = async ({ params, searchParams }: Props) => {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw);
  const { window } = await searchParams;
  const windowCity = cityWindowPlace(window);

  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    profile,
  ] = await Promise.all([supabase.auth.getUser(), getProfileByUsername(username)]);
  if (!profile?.username || !profile.onboarded_at) notFound();

  const viewer = user && !user.is_anonymous ? user : null;
  // 첫 공개 전(12/24 HJ "일단 관리자만")에는 관리자 말고는 방이 없는 것처럼 보인다.
  if (!(await canViewGrowingLibrary(viewer))) notFound();
  if (viewer?.id === profile.id) {
    redirect(windowCity ? `${MY_ROOM_PATH}?window=${windowCity}` : MY_ROOM_PATH);
  }
  const viewerProfile = viewer ? await getProfile(viewer.id) : null;

  return (
    <RoomScreen
      viewer={viewer}
      viewerProfile={viewerProfile}
      profile={profile}
      windowCity={windowCity}
    />
  );
};

export default PublicRoomPage;

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { username } = await params;
  // 같은 책 목록은 /아이디 서재가 이미 색인된다 — 방은 공유 링크로만
  const robots = { index: false, follow: true };
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    profile,
  ] = await Promise.all([supabase.auth.getUser(), getProfileByUsername(decodeURIComponent(username))]);
  // 잠겨 있으면(관리자만) 남에게 주인 이름도 알리지 않는다
  const viewer = user && !user.is_anonymous ? user : null;
  if (!profile?.username || !(await canViewGrowingLibrary(viewer))) {
    return { title: '자라는 서재 | page0127.', robots };
  }
  const title = `${toDisplayName(profile)}님의 자라는 서재 | page0127.`;
  const [appearance, snapshot] = await Promise.all([
    getPublishedRoomAppearance(profile.id),
    getRoomSnapshot(profile.id),
  ]);
  // 링크 미리보기: 내 방 사진(없으면 대표 배너) — HJ 12/24
  const image = roomShareImage(appearance.style, snapshot.urls);
  const share = buildShareMetadata({
    path: publicRoomPath(profile.username),
    title,
    description: '책을 다 읽을 때마다 한 권씩 꽂히는 방이에요.',
  });
  return {
    title,
    robots,
    ...share,
    openGraph: { ...share.openGraph, images: [image] },
    twitter: { ...share.twitter, images: [image.url] },
  };
};
