import Link from 'next/link';

import { Plus } from 'lucide-react';

import {
  kstToday,
  parseDateRange,
  type RangeSearchParams,
} from '@/shared/lib/admin/dateRange';
import { AdminPageLink } from '@/shared/ui/AdminPageLink';

import { formatStoryShortDate } from '@/entities/story';
import { storyPath } from '@/entities/story/model/paths';

import { getLatestBlogIndex } from '@/features/admin-analytics/api/getMetricSnapshots';
import { getBlogSearch } from '@/features/admin-analytics/api/getSearchTrend';
import { getStoryViews } from '@/features/admin-analytics/api/getStoryViews';
import {
  indexLabel,
  type IndexTone,
} from '@/features/admin-analytics/lib/indexStatus';
import { getAdminStories } from '@/features/admin-stories/api/getAdminStories';
import { getStoryEngagement } from '@/features/admin-stories/api/getStoryEngagement';

import { PeriodPicker } from '@/widgets/admin/ui/PeriodPicker';

import type { BlogSearchStats } from '@/features/admin-analytics/lib/searchConsole';
import type { StoryEngagement } from '@/features/admin-stories/api/getStoryEngagement';

// 조회수는 GA 를 매번 새로 묻는다 — 관리자만 보는 화면이라 호출 수가 적다
export const dynamic = 'force-dynamic';

type AdminStoriesPageProps = { searchParams: Promise<RangeSearchParams> };

/** 1,234 · 0 은 "—" (GA 에 아직 기록이 없는 글) */
const formatCount = (value: number | undefined) =>
  value ? value.toLocaleString('ko-KR') : '—';

const TONE_CLASS: Record<IndexTone, string> = {
  good: 'bg-primary/10 text-primary',
  warn: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  bad: 'bg-destructive/10 text-destructive',
  unknown: 'bg-muted text-text-subtle',
};

export default async function AdminStoriesPage({
  searchParams,
}: AdminStoriesPageProps) {
  const now = new Date();
  const range = parseDateRange(await searchParams, now);
  // 글 목록(DB)·조회수(GA)·검색(GSC)·색인(크론 스냅샷)·좋아요/댓글(DB)은 서로 기다릴 필요가 없다.
  // 곁가지 숫자는 각자 실패해도 글 목록은 그대로 보인다(결과 타입·null 로 실패를 표현)
  const [stories, views, search, index, engagement] = await Promise.all([
    getAdminStories(),
    getStoryViews(range),
    getBlogSearch(range),
    getLatestBlogIndex(),
    getStoryEngagement(),
  ]);
  const indexItems = index?.payload?.items;

  return (
    <section>
      <div className='mb-4 flex items-start justify-between gap-4'>
        <div>
          <h1 className='mb-1 text-base font-medium'>책 이야기</h1>
          <p className='text-xs text-text-subtle'>
            독후감·인물관계도·독서 이야기(/blog). 저장하면 배포 없이 바로 공개
            페이지에 반영돼요.
          </p>
        </div>
        <Link
          href='/admin/stories/new'
          className='inline-flex shrink-0 items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground'
        >
          <Plus className='size-4' aria-hidden />새 글
        </Link>
      </div>

      <div className='mb-3 flex flex-col gap-1.5'>
        <PeriodPicker
          basePath='/admin/stories'
          range={range}
          maxDate={kstToday(now)}
        />
        <p className='text-xs text-text-subtle'>
          조회 = 기간 안 페이지뷰 · 사람 수 (GA, 한국 접속만 · 하루쯤 늦게
          반영될 수 있어요)
          {views.status === 'unconfigured' && ' — GA 설정이 없어 못 불러왔어요'}
          {views.status === 'error' && ' — 지금은 GA 를 불러오지 못했어요'}
        </p>
        <p className='text-xs text-text-subtle'>
          검색 = 구글 검색 노출 · 클릭 · 평균 순위 · 대표 검색어 (Search
          Console, 2~3일 늦게 반영)
          {search.status === 'unconfigured' &&
            ' — Search Console 설정이 없어요'}
          {search.status === 'error' &&
            ' — 지금은 Search Console 을 불러오지 못했어요'}
          {' · '}색인 ={' '}
          {index?.date
            ? `${index.date} 검사 기준 (매일 0시 20분)`
            : index === null
              ? '불러오지 못했어요'
              : '첫 검사 전 (매일 0시 20분에 검사해요)'}
        </p>
      </div>

      {stories === null ? (
        <p className='text-sm text-destructive'>
          목록을 불러오지 못했어요. 새로고침해 주세요.
        </p>
      ) : stories.length === 0 ? (
        <p className='text-sm text-text-subtle'>아직 글이 없어요.</p>
      ) : (
        <ul className='divide-y divide-line rounded-md border border-line'>
          {stories.map((story) => (
            <li key={story.id} className='flex flex-wrap items-center'>
              <Link
                href={`/admin/stories/${story.id}`}
                className='flex min-w-0 basis-full items-center gap-3 p-3 hover:bg-accent sm:flex-1'
              >
                <span
                  className={`shrink-0 rounded px-2 py-0.5 text-xs ${story.isPublished ? 'bg-primary/10 text-primary' : 'bg-muted text-text-subtle'}`}
                >
                  {story.isPublished ? '공개' : '초안'}
                </span>
                <span className='min-w-0 flex-1'>
                  <span className='block truncate text-sm font-medium'>
                    {story.title}
                  </span>
                  <span className='block truncate text-xs text-text-subtle'>
                    {story.bookTitle || '독서 이야기'}
                  </span>
                  {story.isPublished && (
                    <StorySignals
                      search={
                        search.status === 'ok'
                          ? search.bySlug.get(story.slug)
                          : undefined
                      }
                      searchOk={search.status === 'ok'}
                      verdict={indexItems?.[story.slug]?.verdict}
                      coverage={indexItems?.[story.slug]?.coverageState ?? null}
                      engagement={engagement?.get(story.id)}
                    />
                  )}
                </span>
                {views.status === 'ok' && (
                  <span className='w-20 shrink-0 text-right text-xs tabular-nums text-text-body'>
                    <b className='font-semibold text-text-strong'>
                      {formatCount(views.bySlug.get(story.slug)?.views)}
                    </b>{' '}
                    조회
                    <span className='block text-text-subtle'>
                      {formatCount(views.bySlug.get(story.slug)?.users)}명
                    </span>
                  </span>
                )}
                <span className='shrink-0 text-xs text-text-subtle'>
                  {formatStoryShortDate(story.updatedAt)} 수정
                </span>
              </Link>
              {story.isPublished && (
                <div className='min-w-0 px-3 pb-3 text-xs sm:max-w-48 sm:pb-0'>
                  <AdminPageLink
                    path={storyPath(story.slug)}
                    title='공개 글 열기'
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type StorySignalsProps = {
  search: BlogSearchStats | undefined;
  searchOk: boolean;
  verdict: string | undefined;
  coverage: string | null;
  engagement: StoryEngagement | undefined;
};

/** 글 한 줄 아래 작은 숫자들 — 검색에 보이나(색인·노출·클릭·순위·검색어), 독자가 반응했나(좋아요·댓글) */
const StorySignals = ({
  search,
  searchOk,
  verdict,
  coverage,
  engagement,
}: StorySignalsProps) => {
  const idx = indexLabel(verdict);
  return (
    <span className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-body'>
      <span
        className={`rounded px-1.5 py-px ${TONE_CLASS[idx.tone]}`}
        title={coverage ?? undefined}
      >
        {idx.label}
      </span>
      {searchOk && (
        <span className='tabular-nums'>
          {search && search.impressions > 0 ? (
            <>
              노출 {formatCount(search.impressions)} · 클릭{' '}
              {search.clicks.toLocaleString('ko-KR')}
              {search.ctr !== null && ` (${(search.ctr * 100).toFixed(1)}%)`}
              {search.position !== null && ` · ${search.position.toFixed(1)}위`}
            </>
          ) : (
            '검색 노출 없음'
          )}
        </span>
      )}
      {search?.topQuery && (
        <span
          className='min-w-0 max-w-full truncate text-text-subtle'
          title={search.topQuery}
        >
          “{search.topQuery}”
        </span>
      )}
      {engagement && (engagement.likes > 0 || engagement.comments > 0) && (
        <span className='tabular-nums text-text-subtle'>
          좋아요 {engagement.likes} · 댓글 {engagement.comments}
        </span>
      )}
    </span>
  );
};
