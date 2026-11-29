import { buildStoriesRss } from '@/entities/story/model/rss';
import { getPublishedStories } from '@/entities/story/server';

/**
 * /rss.xml — 책 이야기 RSS 2.0 피드. 네이버 서치어드바이저 "RSS 제출"에 넣는 주소다(HJ 2026-11-29 A안).
 *
 * - 정적(ISR): CDN 에서 내보내고 하루에 한 번 다시 만든다. 어드민에서 글을 저장하면
 *   revalidateStoryPages() 가 이 경로도 버려서 바로 새 글이 보인다.
 * - 목록은 /blog·사이트맵과 같은 캐시(getPublishedStories)를 쓴다 → DB 를 따로 부르지 않는다.
 * - DB 오류는 그대로 던진다 — ISR 은 다시 만들다 실패하면 지난 피드를 계속 보여 준다(빈 피드로 굳지 않는다).
 */
export const revalidate = 86400;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const GET = async () => {
  const stories = await getPublishedStories();
  return new Response(buildStoriesRss(stories, siteUrl), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
