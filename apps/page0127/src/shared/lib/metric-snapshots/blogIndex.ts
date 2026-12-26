import { setTimeout as delay } from 'node:timers/promises';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { getCachedGoogleAccessToken } from '@/shared/lib/google/serviceAccount';

import 'server-only';

/**
 * 블로그 글 색인 여부 — Search Console URL 검사 API(무료, 속성당 하루 2,000번·분당 600번).
 *
 * 어드민을 열 때마다 글 수만큼 부르면 느리고 한도도 아깝다 → 크론이 하루 한 번 검사해 저장한다.
 * 응답 필드는 공식 문서의 InspectionResult.indexStatusResult 그대로:
 *   verdict 'PASS'(색인됨) | 'NEUTRAL'(제외) | 'FAIL' | 'PARTIAL' | 'VERDICT_UNSPECIFIED'
 *   coverageState 예: 'Submitted and indexed', 'Crawled - currently not indexed', 'URL is unknown to Google'
 */
const INSPECT_URL =
  'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect';
const SC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
// 동시에 몇 개씩 — 분당 600번 한도와 함수 시간 사이에서 넉넉한 값
const CONCURRENCY = 3;

export type BlogIndexItem = {
  verdict: string;
  coverageState: string | null;
  lastCrawlTime: string | null;
};

export type BlogIndexPayload = {
  checkedAt: string;
  items: Record<string, BlogIndexItem>;
  /** 검사 자체가 실패한 글 — 다음 날 다시 본다 */
  failed: string[];
};

const listPublishedSlugs = async (): Promise<string[]> => {
  const { data, error } = await createAdminClient()
    .from('stories')
    .select('slug')
    .eq('is_published', true);
  if (error) throw new Error(`공개 글 목록 실패: ${error.message}`);
  return (data ?? []).map((r) => r.slug as string);
};

const inspect = async (
  token: string,
  siteUrl: string,
  url: string
): Promise<BlogIndexItem> => {
  const request = () =>
    fetch(INSPECT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ inspectionUrl: url, siteUrl, languageCode: 'ko' }),
      cache: 'no-store',
    });
  let res = await request();
  // 읽기 전용 검사에서 Google의 일시적인 서버 오류만 한 번 재시도한다.
  if (res.status >= 500) {
    await res.body?.cancel().catch(() => {});
    await delay(500);
    res = await request();
  }
  if (!res.ok)
    throw new Error(`URL 검사 실패 (${res.status}): ${await res.text()}`);
  const json = (await res.json()) as {
    inspectionResult?: {
      indexStatusResult?: {
        verdict?: string;
        coverageState?: string;
        lastCrawlTime?: string;
      };
    };
  };
  const r = json.inspectionResult?.indexStatusResult;
  return {
    verdict: r?.verdict ?? 'VERDICT_UNSPECIFIED',
    coverageState: r?.coverageState ?? null,
    lastCrawlTime: r?.lastCrawlTime ?? null,
  };
};

export async function inspectBlogIndex(now: Date): Promise<BlogIndexPayload> {
  const siteUrl = process.env.SEARCH_CONSOLE_SITE_URL;
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl || !origin)
    throw new Error('SEARCH_CONSOLE_SITE_URL 또는 NEXT_PUBLIC_SITE_URL 없음');

  const slugs = await listPublishedSlugs();
  const token = await getCachedGoogleAccessToken([SC_SCOPE]);
  const items: Record<string, BlogIndexItem> = {};
  const failed: string[] = [];

  for (let i = 0; i < slugs.length; i += CONCURRENCY) {
    await Promise.all(
      slugs.slice(i, i + CONCURRENCY).map(async (slug) => {
        try {
          items[slug] = await inspect(
            token,
            siteUrl,
            `${origin}/blog/${encodeURIComponent(slug)}`
          );
        } catch (e) {
          console.error(
            `[cron] 색인 검사 실패 ${slug}:`,
            e instanceof Error ? e.message : e
          );
          failed.push(slug);
        }
      })
    );
  }
  return { checkedAt: now.toISOString(), items, failed };
}
