import { unstable_cache } from 'next/cache';

import { toSpineSource } from '../model/spineSource';
import { analyzeSpine } from './analyzeSpine';

import type { Book } from '../types';

import 'server-only';

type Candidate = Pick<
  Book,
  'is_public' | 'is_masked' | 'spine_image' | 'provider_item_id' | 'shelf_spine'
>;
const MAX_BYTES = 96 * 1024;
const BUDGET_MS = 500;

function allowedSource(src: string) {
  if (/^https:\/\/image\.yes24\.com\/goods\/\d+\/SIDE\/L$/.test(src))
    return true;
  try {
    const url = new URL(src);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      url.origin ===
        new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin &&
      url.pathname.startsWith('/storage/v1/object/public/book-covers/') &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

const inspect = unstable_cache(
  async (url: string) => {
    const response = await fetch(url, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(BUDGET_MS),
    });
    const reader = response.body?.getReader();
    if (!reader) return null;
    try {
      if (!response.ok) throw new Error('책등 이미지 응답 실패');
      if (
        !response.headers.get('content-type')?.startsWith('image/jpeg') ||
        Number(response.headers.get('content-length')) > MAX_BYTES
      )
        return null;
      const bytes = new Uint8Array(MAX_BYTES);
      let length = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (length + value.length > MAX_BYTES) return null;
        bytes.set(value, length);
        length += value.length;
      }
      return analyzeSpine(bytes.subarray(0, length));
    } finally {
      await reader.cancel().catch(() => {});
    }
  },
  ['shelf-spine-profile-v1'],
  { revalidate: 7 * 24 * 3600 }
);

/** 공개 이미지 한 장당 한 번만 분석한다. 조회가 늦으면 이번 렌더에서는 기존 칸을 유지한다. */
export async function prepareShelfSpines(books: readonly Candidate[]) {
  const groups = new Map<string, Candidate[]>();
  for (const book of books) {
    if (!book.is_public || book.is_masked || !book.spine_image) continue;
    const { src } = toSpineSource(book);
    if (!src || !allowedSource(src)) continue;
    const group = groups.get(src);
    if (group) group.push(book);
    else groups.set(src, [book]);
  }
  if (!groups.size) return;
  const entries = groups.entries();
  let expired = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  async function worker() {
    for (const [url, group] of entries) {
      if (expired) break;
      const profile = await inspect(url).catch(() => null);
      if (expired) break;
      if (profile) for (const book of group) book.shelf_spine = profile;
    }
  }
  try {
    await Promise.race([
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, BUDGET_MS);
      }),
      Promise.all(Array.from({ length: Math.min(groups.size, 6) }, worker)),
    ]);
  } finally {
    expired = true;
    clearTimeout(timer);
  }
}
