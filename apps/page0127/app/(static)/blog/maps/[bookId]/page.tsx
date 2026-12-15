import { redirect } from 'next/navigation';

import { mapThumb } from '@/entities/story/model/mapThumb';
import { storyMapPath } from '@/entities/story/model/paths';
import { getPublishedStories } from '@/entities/story/server';

// 글 주소를 바꾸거나 공개를 거둔 뒤에도 오래된 알림이 404로 이어지지 않게 한다.
export default async function MapNotificationPage({
  params,
  searchParams,
}: {
  searchParams: Promise<{ np?: string }>;
  params: Promise<{ bookId: string }>;
}) {
  const { bookId } = await params;
  const stories = await getPublishedStories();
  const story = stories.find(
    (item) => item.bookId === bookId && mapThumb(item)
  );
  const path = story ? storyMapPath(story.slug) : '/blog?view=maps';
  if ((await searchParams).np !== 'story_map_ready') redirect(path);
  // 서비스워커가 붙인 푸시 열람 표시만 원래 링크로 전달한다.
  const target = new URL(path, 'https://page0127.com');
  target.searchParams.set('np', 'story_map_ready');
  redirect(target.pathname + target.search + target.hash);
}
