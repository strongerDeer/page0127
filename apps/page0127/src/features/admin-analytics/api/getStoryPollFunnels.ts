import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import {
  getCachedGoogleAccessToken,
  missingGoogleConfig,
} from '@/shared/lib/google/serviceAccount';

import { STORY_POLLS } from '@/features/story-poll/model';

import { cacheGaResult } from '../lib/gaCache';
import { fetchWithGaRetry, mapWithConcurrency } from '../lib/gaRetry';
import {
  readStoryPollFunnel,
  type StoryPollFunnel,
  storyPollFunnelRequest,
} from '../lib/storyPollFunnel';

import type { DateRange } from '@/shared/lib/admin/dateRange';

type Result =
  | { status: 'ok'; funnels: StoryPollFunnel[] }
  | { status: 'unconfigured'; missing: string[] }
  | { status: 'error' };

const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

async function loadStoryPollFunnels(
  range: DateRange,
  slugs: readonly string[]
): Promise<Result> {
  const propertyId = process.env.GA4_PROPERTY_ID;
  const missing = missingGoogleConfig(propertyId ? [] : ['GA4_PROPERTY_ID']);
  if (!propertyId || missing.length) return { status: 'unconfigured', missing };

  try {
    const token = await getCachedGoogleAccessToken([GA_SCOPE]);
    const funnels = await mapWithConcurrency(slugs, 2, async (slug) => {
      const response = await fetchWithGaRetry(() =>
        fetch(
          `https://analyticsdata.googleapis.com/v1alpha/properties/${propertyId}:runFunnelReport`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(storyPollFunnelRequest(range, slug)),
            cache: 'no-store',
          }
        )
      );
      if (!response.ok) {
        throw new Error(
          `GA4 조회 실패 (${response.status}) ${await response.text()}`
        );
      }
      const { funnelVisualization } = (await response.json()) as {
        funnelVisualization?: Parameters<typeof readStoryPollFunnel>[1];
      };
      return readStoryPollFunnel(slug, funnelVisualization);
    });
    return { status: 'ok', funnels };
  } catch (error) {
    console.error('[admin] GA4 책 이야기 투표 퍼널 조회 실패', error);
    return { status: 'error' };
  }
}

const cached = cacheGaResult(loadStoryPollFunnels, 'ga-story-poll-funnels');

export async function getStoryPollFunnels(range: DateRange): Promise<Result> {
  await assertAdmin();
  const { data, error } = await createAdminClient()
    .from('stories')
    .select('slug')
    .eq('is_published', true)
    .not('poll', 'is', null)
    .order('slug');
  if (error) return { status: 'error' };
  return cached(range, [
    ...new Set([
      ...STORY_POLLS.map(({ slug }) => slug),
      ...(data ?? []).map((row) => row.slug as string),
    ]),
  ]);
}
