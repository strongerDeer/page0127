import { getDemoOwnerClient } from '@/shared/lib/demo/demoOwnerClient';
import { loadAvatarSrc } from '@/shared/lib/og/loadImage';
import { PRIVATE_IMAGE_CACHE_CONTROL, renderOg } from '@/shared/lib/og/render';
import { StoryCard } from '@/shared/lib/og/StoryCard';
import { STORY_SIZE } from '@/shared/lib/og/theme';

import { getPublicReadingBooks } from '@/entities/book/api/getPublicReadingBooks';
import { getPublicProfileByUsername } from '@/entities/profile/api/getPublicProfileByUsername';

import { getReaderShareData } from '@/widgets/public-library/api/getReaderShareData';
import {
  resolveStoryCovers,
  resolveStoryShelf,
} from '@/widgets/public-library/api/resolveStoryShelf';
import { toStoryCardProps } from '@/widgets/public-library/model/storyCard';

// 서재 이미지 저장 모달이 사용하는 스토리 이미지 (1080×1920).
// 공유 카드(opengraph-image)와 같은 데이터·같은 명함 규칙, 크기만 다르다.
//
// runtime 을 지정하지 않는다 = Node.js 런타임 (opengraph-image.tsx 와 같은 이유 —
// next/og 번들이 Edge 1MB 한도를 넘는다). 캐시 헤더는 renderOg 가 붙인다(1시간).

type Context = { params: Promise<{ username: string }> };

export const GET = async (_request: Request, { params }: Context) => {
  const { username } = await params;

  // OG 와 달리 크롤러가 아니라 서재 화면의 버튼이 부른다 — 없는 서재면 그릴 것이 없다
  let data: Awaited<ReturnType<typeof getReaderShareData>> = null;
  // 체험 계정 본인만 자기 세션으로 조회한다(체험 책은 RLS 로 본인에게만 보인다) — demoOwnerClient 주석
  let demoClient: Awaited<ReturnType<typeof getDemoOwnerClient>> = null;
  try {
    const owner = await getPublicProfileByUsername(username);
    demoClient = await getDemoOwnerClient(owner?.id);
    data = await getReaderShareData(username, demoClient ?? undefined);
  } catch (error) {
    console.error('서재 스토리 이미지 조회 실패:', error);
    return new Response('조회 실패', { status: 500 });
  }
  if (!data) return new Response('없는 서재', { status: 404 });

  const readingBooks =
    data.books.length === 0
      ? await getPublicReadingBooks(data.userId, demoClient ?? undefined)
      : [];

  const props = toStoryCardProps(
    data,
    username,
    process.env.NEXT_PUBLIC_SITE_URL,
    readingBooks
  );
  // 책등을 미리 받아 실제 폭으로 단을 나눈다 — 추정으로 나누면 빈 둘째 단이 섰다
  const shelf = props.shelf && (await resolveStoryShelf(props.shelf));

  return renderOg(
    <StoryCard
      {...props}
      // WebP·죽은 주소면 null → 이름 첫 글자(loadAvatarSrc 주석)
      photoUrl={await loadAvatarSrc(props.photoUrl)}
      shelf={shelf}
      covers={shelf ? [] : await resolveStoryCovers(props.covers)}
    />,
    STORY_SIZE,
    // 체험 본인 세션으로 그린 그림은 CDN 에 올리지 않는다
    demoClient ? PRIVATE_IMAGE_CACHE_CONTROL : undefined
  );
};
