import type { StoryViewsResult } from '../api/getStoryViews';

export type SiteStoryViews =
  | { status: 'ok'; started: string; counts: Record<string, number> }
  | { status: 'before'; started?: string }
  | { status: 'error' };

export function storyViewLabels(
  site: SiteStoryViews,
  ga: StoryViewsResult,
  id: string,
  slug: string
) {
  const stats = ga.status === 'ok' ? ga.bySlug.get(slug) : null;
  return {
    site:
      site.status === 'error'
        ? '조회 불가'
        : site.status === 'before'
          ? '수집 전'
          : (site.counts[id] ?? 0).toLocaleString('ko-KR') + '회',
    ga:
      ga.status === 'ok'
        ? (stats?.views ?? 0).toLocaleString('ko-KR') +
          '회 · ' +
          (stats?.users ?? 0).toLocaleString('ko-KR') +
          '명'
        : '조회 불가',
  };
}
