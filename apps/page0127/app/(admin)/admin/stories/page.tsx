import Link from 'next/link';

import { Check, CircleAlert, Eye, EyeOff, Plus, Search } from 'lucide-react';

import {
  kstToday,
  parseDateRange,
  type RangeSearchParams,
} from '@/shared/lib/admin/dateRange';
import { AdminPageLink } from '@/shared/ui/AdminPageLink';

import { formatStoryShortDate } from '@/entities/story';
import { storyMapPath, storyPath } from '@/entities/story/model/paths';

import { getLatestBlogIndex } from '@/features/admin-analytics/api/getMetricSnapshots';
import { getBlogSearch } from '@/features/admin-analytics/api/getSearchTrend';
import { getSiteStoryViews } from '@/features/admin-analytics/api/getSiteStoryViews';
import { getStoryViews } from '@/features/admin-analytics/api/getStoryViews';
import {
  indexLabel,
  type IndexTone,
} from '@/features/admin-analytics/lib/indexStatus';
import { storyViewLabels } from '@/features/admin-analytics/lib/siteStoryViews';
import { getAdminStories } from '@/features/admin-stories/api/getAdminStories';
import { getMapRequests } from '@/features/admin-stories/api/getMapRequests';
import { getStoryEngagement } from '@/features/admin-stories/api/getStoryEngagement';
import { setMapProduction } from '@/features/admin-stories/api/setMapProduction';
import {
  StorySort,
  type StorySortValue,
} from '@/features/admin-stories/ui/StorySort';

import { PeriodPicker } from '@/widgets/admin/ui/PeriodPicker';

import type { BlogSearchStats } from '@/features/admin-analytics/lib/searchConsole';
import type { StoryEngagement } from '@/features/admin-stories/api/getStoryEngagement';

// 조회수는 GA 를 매번 새로 묻는다 — 관리자만 보는 화면이라 호출 수가 적다
export const dynamic = 'force-dynamic';

type AdminStoriesPageProps = {
  searchParams: Promise<RangeSearchParams & { sort?: string | string[] }>;
};

/** 1,234 · 0 은 "—" (GA 에 아직 기록이 없는 글) */
const formatCount = (value: number | undefined) =>
  value ? value.toLocaleString('ko-KR') : '—';

const INDEX_STATUS: Record<
  IndexTone,
  { icon: typeof Check; className: string }
> = {
  good: { icon: Check, className: 'text-text-subtle' },
  warn: {
    icon: CircleAlert,
    className:
      'bg-amber-100 font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
  },
  bad: {
    icon: CircleAlert,
    className: 'bg-destructive/10 font-semibold text-destructive',
  },
  unknown: { icon: Search, className: 'text-text-subtle' },
};

const StoryVisibility = ({ published }: { published: boolean }) => {
  const Icon = published ? Eye : EyeOff;

  return (
    <span
      className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs leading-5 font-semibold ${published ? 'bg-primary/10 text-primary' : 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'}`}
    >
      <Icon className='size-3.5' aria-hidden />
      {published ? '공개' : '비공개'}
    </span>
  );
};

export default async function AdminStoriesPage({
  searchParams,
}: AdminStoriesPageProps) {
  const now = new Date();
  const params = await searchParams;
  const range = parseDateRange(params, now);
  const sort: StorySortValue =
    params.sort === 'site' ||
    params.sort === 'views' ||
    params.sort === 'impressions'
      ? params.sort
      : 'updated';
  // 글 목록(DB)·조회수(GA)·검색(GSC)·색인(크론 스냅샷)·좋아요/댓글(DB)은 서로 기다릴 필요가 없다.
  // 곁가지 숫자는 각자 실패해도 글 목록은 그대로 보인다(결과 타입·null 로 실패를 표현)
  const [stories, views, site, search, index, engagement, mapRequests] =
    await Promise.all([
      getAdminStories(),
      getStoryViews(range),
      getSiteStoryViews(range),
      getBlogSearch(range),
      getLatestBlogIndex(),
      getStoryEngagement(),
      getMapRequests(),
    ]);
  const indexItems = index?.payload?.items;
  const metric = (slug: string, id: string) => {
    if (sort === 'site' && site.status === 'ok') return site.counts[id] ?? 0;
    if (sort === 'views' && views.status === 'ok')
      return views.bySlug.get(slug)?.views ?? 0;
    if (sort === 'impressions' && search.status === 'ok')
      return search.bySlug.get(slug)?.impressions ?? 0;
    return 0;
  };
  const ordered =
    stories &&
    [...stories].sort(
      (a, b) =>
        metric(b.slug, b.id) - metric(a.slug, a.id) ||
        b.updatedAt.localeCompare(a.updatedAt)
    );

  return (
    <section>
      <div className='mb-4 flex items-start justify-between gap-4'>
        <div>
          <h1 className='mb-1 text-xl font-bold tracking-tight'>책 이야기</h1>
          <p className='text-sm text-text-subtle'>독후감·인물관계도 관리</p>
        </div>
        <Link
          href='/admin/stories/new'
          className='inline-flex shrink-0 items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground'
        >
          <Plus className='size-4' aria-hidden />새 글
        </Link>
      </div>

      <details className='mb-4 rounded-lg border border-line p-3 text-sm'>
        <summary className='cursor-pointer font-medium'>
          인물관계도 신청 · 전체 기간
        </summary>
        {mapRequests === null ? (
          <p className='mt-2 text-text-subtle'>
            신청 내역을 불러오지 못했어요.
          </p>
        ) : !mapRequests.length ? (
          <p className='mt-2 text-text-subtle'>아직 신청한 책이 없어요.</p>
        ) : (
          <>
            <p className='mt-2 text-xs text-text-subtle'>
              같은 ISBN으로 신청한 회원 수 기준 상위 100권이에요.
            </p>
            <ol className='mt-2 max-h-72 divide-y divide-line-soft overflow-auto'>
              {mapRequests.map(
                ({
                  isbn,
                  title,
                  author,
                  publisher,
                  requests,
                  status,
                  slug,
                }) => (
                  <li
                    key={isbn}
                    className='flex flex-wrap items-center justify-between gap-2 py-2'
                  >
                    <span className='wrap-anywhere'>
                      {title} · {author}
                      <span className='block text-xs text-text-subtle'>
                        {publisher} · {isbn}
                      </span>
                    </span>
                    <div className='flex shrink-0 flex-wrap items-center justify-end gap-2'>
                      <span className='font-semibold text-primary'>
                        {requests}명
                      </span>
                      {slug ? (
                        <Link href={storyMapPath(slug)} className='underline'>
                          완성 · 보기
                        </Link>
                      ) : (
                        <form action={setMapProduction}>
                          <input type='hidden' name='isbn' value={isbn} />
                          <button
                            type='submit'
                            name='status'
                            value={status === 'making' ? 'requested' : 'making'}
                            aria-label={`${title} ${status === 'making' ? '제작 중 표시 해제' : '제작 시작'}`}
                            className='rounded-lg border border-line px-2 py-1.5 text-xs hover:bg-sunken'
                          >
                            {status === 'making'
                              ? '제작 중 · 해제'
                              : '제작 시작'}
                          </button>
                        </form>
                      )}
                    </div>
                  </li>
                )
              )}
            </ol>
          </>
        )}
      </details>

      <div className='mb-3 space-y-2'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <PeriodPicker
            basePath='/admin/stories'
            range={range}
            maxDate={kstToday(now)}
            query={sort === 'updated' ? undefined : { sort }}
          />
          <StorySort value={sort} />
        </div>
        <p className='text-xs text-text-subtle'>
          {site.status === 'error'
            ? '사이트 조회를 불러오지 못했어요.'
            : site.status === 'before'
              ? site.started
                ? '사이트 조회 수집 전 기간이에요. ' +
                  site.started +
                  '부터 집계해요.'
                : '사이트 조회는 첫 공개 글 조회부터 집계해요.'
              : '사이트 조회는 ' +
                site.started +
                ' 최초 수집 시점부터 집계해요.'}
        </p>
        <details className='text-xs text-text-subtle'>
          <summary className='w-fit cursor-pointer'>
            조회·검색 지표 기준
          </summary>
          <p className='mt-1'>
            사이트 조회는 한국 시간 기준 공개 글이 화면에 표시된 횟수예요. 같은
            브라우저에서 같은 글은 첫 조회 후 30분 동안 한 번만 세요. GA4 국내
            조회·방문자는 한국 접속 기준이며 사이트 조회와 집계 방식이 달라요.
            검색 지표는 2~3일 늦게 반영돼요.
            {views.status !== 'ok' && ' GA4 데이터를 불러오지 못했어요.'}
            {search.status !== 'ok' && ' 검색 데이터를 불러오지 못했어요.'}
            {index?.date && ` 색인은 ${index.date} 검사 기준이에요.`}
          </p>
        </details>
      </div>

      {ordered === null ? (
        <p className='text-sm text-destructive'>
          목록을 불러오지 못했어요. 새로고침해 주세요.
        </p>
      ) : ordered.length === 0 ? (
        <p className='text-sm text-text-subtle'>아직 글이 없어요.</p>
      ) : (
        <div className='overflow-hidden rounded-md border border-line'>
          <div
            aria-hidden
            className='hidden grid-cols-[minmax(0,1fr)_11rem_6rem_5rem] gap-4 border-b border-line bg-muted px-4 py-2 text-xs font-medium text-text-subtle md:grid'
          >
            <span>글</span>
            <span className='text-right'>
              사이트 조회
              <br />
              GA4 국내 조회 · 방문자
            </span>
            <span className='text-right'>수정일</span>
            <span className='text-center'>공개 페이지</span>
          </div>
          <ul className='divide-y divide-line'>
            {ordered.map((story) => {
              const stats = storyViewLabels(site, views, story.id, story.slug);
              return (
                <li
                  key={story.id}
                  className='grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-3 py-3.5 hover:bg-accent/50 sm:px-4 md:grid-cols-[minmax(0,1fr)_11rem_6rem_5rem]'
                >
                  <div className='col-span-2 min-w-0 md:col-span-1'>
                    <div className='flex items-start gap-2'>
                      <StoryVisibility published={story.isPublished} />
                      {/* Load the editor document so its local-video policy applies. */}
                      <a
                        href={`/admin/stories/${story.id}`}
                        className='min-w-0 break-keep wrap-anywhere text-base leading-snug font-semibold text-text-strong hover:underline'
                      >
                        {story.title}
                      </a>
                    </div>
                    {story.bookTitle && (
                      <p className='mt-1 text-sm text-text-subtle'>
                        {story.bookTitle}
                      </p>
                    )}
                    {story.isPublished && (
                      <StorySignals
                        search={
                          search.status === 'ok'
                            ? search.bySlug.get(story.slug)
                            : undefined
                        }
                        searchOk={search.status === 'ok'}
                        verdict={indexItems?.[story.slug]?.verdict}
                        coverage={
                          indexItems?.[story.slug]?.coverageState ?? null
                        }
                        engagement={engagement?.get(story.id)}
                      />
                    )}
                  </div>
                  <div className='col-span-2 text-xs tabular-nums text-text-subtle md:col-span-1 md:text-right'>
                    <div className='font-semibold text-text-strong'>
                      사이트 조회 {stats.site}
                    </div>
                    <div className='mt-1'>
                      GA4 국내 조회 · 방문자 {stats.ga}
                    </div>
                  </div>
                  <div className='text-left text-xs tabular-nums text-text-subtle md:text-right'>
                    <time dateTime={story.updatedAt}>
                      {formatStoryShortDate(story.updatedAt)}
                    </time>
                    <span className='md:hidden'> 수정</span>
                  </div>
                  <div className='text-center text-xs'>
                    {story.isPublished && (
                      <AdminPageLink
                        path={storyPath(story.slug)}
                        title='공개 글 열기'
                        showPath={false}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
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
  const { icon: IndexIcon, className } = INDEX_STATUS[idx.tone];
  return (
    <span className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-body'>
      <span
        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 ${className}`}
        title={coverage ?? undefined}
      >
        <IndexIcon className='size-3.5' aria-hidden />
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
