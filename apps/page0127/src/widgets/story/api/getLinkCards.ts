import { collectLinkCardPaths, mapThumb, storyPath } from '@/entities/story';
import { getPublishedStories } from '@/entities/story/server';
import { getTypingWork } from '@/entities/typing/content/works';

import type { LinkCardData } from '@/entities/story';

const BLOG_PREFIX = '/blog/';

/**
 * 필사 페이지 카드 — 작품 데이터에 한 줄 소개가 없어 문구는 여기서 고정한다. 그림은 그 페이지의 OG 그림.
 * 경로는 작품 목록(content/works.ts)의 path 와 같아야 한다. 없는 작품은 카드가 안 그려진다.
 */
const TYPING_CARDS: Record<
  string,
  { workId: 'little-prince' | 'christmas-carol-ko'; description: string }
> = {
  '/typing/little-prince': {
    workId: 'little-prince',
    description: '『어린 왕자』를 한 쪽씩 따라 치며 읽어 보세요.',
  },
  '/typing/christmas-carol': {
    workId: 'christmas-carol-ko',
    description: '한글과 영어로 『크리스마스 캐럴』을 따라 쳐 볼 수 있어요.',
  },
};

/**
 * 본문의 `[[링크카드 /경로]]` 표시 → 카드 정보(경로별). 서버에서 한 번에 찾는다.
 *
 * 왜 서버에서, 왜 DB·정적 데이터만: 우리 글·필사 페이지의 제목·썸네일은 이미 캐시된 목록
 * (getPublishedStories, 하루)과 코드 안 작품 데이터에 있다. 외부 주소를 가져오면 시간 초과·
 * 내부 주소 접근(SSRF) 방어가 필요해 이번엔 뺐다. 못 찾은 경로는 결과에서 빠진다(카드를 안 그린다).
 */
export const getLinkCards = async (
  body: string
): Promise<Record<string, LinkCardData>> => {
  const paths = collectLinkCardPaths(body);
  if (paths.length === 0) return {};

  const needsStories = paths.some((path) => path.startsWith(BLOG_PREFIX));
  const stories = needsStories
    ? await getPublishedStories().catch((error: unknown) => {
        console.warn(
          '[blog] 링크 카드 글 목록 조회 실패:',
          error instanceof Error ? error.message : error
        );
        return [];
      })
    : [];

  const cards: Record<string, LinkCardData> = {};
  for (const path of paths) {
    if (path.startsWith(BLOG_PREFIX)) {
      const story = stories.find((item) => storyPath(item.slug) === path);
      if (!story) continue;
      const image = story.shareImage ?? story.coverImage ?? mapThumb(story);
      cards[path] = {
        href: path,
        label: '책 이야기',
        cta: '책 이야기 읽기',
        title: story.title,
        description: story.description,
        image,
        imagePosition:
          image === story.coverImage ? story.coverPosition : undefined,
      };
      continue;
    }
    const typing = TYPING_CARDS[path];
    const work = typing && getTypingWork(typing.workId);
    if (!typing || !work) continue;
    cards[path] = {
      href: path,
      label: '필사',
      cta: '필사하러 가기',
      title: `${work.title} 필사`,
      description: typing.description,
      // 카톡 미리보기와 같은 그림 — 필사 페이지의 opengraph-image(1200×630)를 그대로 쓴다(HJ 2026-12-13 A안)
      image: { src: `${path}/opengraph-image`, width: 1200, height: 630 },
    };
  }
  return cards;
};
