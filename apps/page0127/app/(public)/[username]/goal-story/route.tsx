import { createClient } from '@/shared/config/supabase/server';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { loadAvatarSrc } from '@/shared/lib/og/loadImage';
import { PRIVATE_IMAGE_CACHE_CONTROL, renderOg } from '@/shared/lib/og/render';
import { StoryCard } from '@/shared/lib/og/StoryCard';
import { STORY_SIZE } from '@/shared/lib/og/theme';

import { getPublicShelfSummary } from '@/entities/book/api/getPublicShelfSummary';
import { getCurrentLibraryYear } from '@/entities/book/model/libraryPeriod';
import { getProfile } from '@/entities/profile/api/getProfile';
import { toDisplayName } from '@/entities/profile/model/displayName';

import {
  resolveStoryCovers,
  resolveStoryShelf,
} from '@/widgets/public-library/api/resolveStoryShelf';
import { toGoalStoryProps } from '@/widgets/public-library/model/goalStory';

// 목표 달성 스토리 이미지 (1080×1920) — 서재 '올해 요약'의 이미지 저장 모달이 받아 간다.
// 서재 스토리(story-image)와 같은 데이터·같은 틀, 주인공만 목표다.
//
// runtime 을 지정하지 않는다 = Node.js 런타임 (opengraph-image.tsx 와 같은 이유 —
// next/og 번들이 Edge 1MB 한도를 넘는다).

type Context = { params: Promise<{ username: string }> };

export const GET = async (_request: Request, { params }: Context) => {
  const { username } = await params;
  const cacheHeaders = {
    'Cache-Control': PRIVATE_IMAGE_CACHE_CONTROL,
    Vary: 'Cookie',
  };
  const missing = () =>
    new Response(null, { status: 404, headers: cacheHeaders });
  const user = await getCurrentUser();
  const profile = user && (await getProfile(user.id));
  if (!profile || profile.username !== username) return missing();

  let shelfData: Awaited<ReturnType<typeof getPublicShelfSummary>>;
  try {
    shelfData = await getPublicShelfSummary(profile.id, await createClient());
  } catch (error) {
    console.error('목표 달성 스토리 이미지 조회 실패:', error);
    return new Response('조회 실패', { status: 500, headers: cacheHeaders });
  }
  // 목표 권수가 들어가는 이미지는 본인만 다운로드한다.
  const props = toGoalStoryProps(
    {
      displayName: toDisplayName(profile),
      photoUrl: profile.photo_url,
      readingGoal: profile.reading_goal,
      year: getCurrentLibraryYear(),
      yearBooks: shelfData.yearBooks,
      books: shelfData.books,
    },
    username,
    process.env.NEXT_PUBLIC_SITE_URL
  );
  if (!props) return missing();

  // 책등을 미리 받아 실제 폭으로 단을 나눈다(story-image 와 같은 이유)
  const shelf = props.shelf && (await resolveStoryShelf(props.shelf));

  const response = await renderOg(
    <StoryCard
      {...props}
      // WebP·죽은 주소면 null → 이름 첫 글자(loadAvatarSrc 주석)
      photoUrl={await loadAvatarSrc(props.photoUrl)}
      shelf={shelf}
      covers={shelf ? [] : await resolveStoryCovers(props.covers)}
    />,
    STORY_SIZE,
    PRIVATE_IMAGE_CACHE_CONTROL
  );
  response.headers.set('Vary', 'Cookie');
  return response;
};
