import { unstable_cache } from 'next/cache';

import { parseYes24CoverItemId, toYes24CoverBase } from '@repo/ui';

import { readImageSize } from '@/shared/lib/og/imageSize';

import { toCoverSource } from '@/entities/book/model/coverSource';
import { isTopRated } from '@/entities/book/model/rating';

import type { Book } from '@/entities/book';

import 'server-only';

const HEADER_BYTES = 32 * 1024;
const LOOKUP_BUDGET_MS = 850;
const LOOKUP_CONCURRENCY = 12;
const MAX_SOURCES = 96;

function coverHeaderUrl(src: string | null): string | undefined {
  const itemId = parseYes24CoverItemId(src);
  if (itemId) return `${toYes24CoverBase(itemId)}/L`;
  if (!src) return;

  // 서버는 지정된 이미지 저장소에서만 읽는다. 책 데이터가 가리키는 임의 주소는 요청하지 않는다.
  try {
    const url = new URL(src);
    const storage = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '');
    if (
      url.protocol === 'https:' &&
      url.origin === storage.origin &&
      !url.username &&
      !url.password &&
      url.pathname.startsWith('/storage/v1/object/public/book-covers/')
    ) {
      url.search = '';
      url.hash = '';
      return url.href;
    }
  } catch {
    return;
  }
}

async function readCoverAspect(url: string): Promise<number | null> {
  const response = await fetch(url, {
    cache: 'no-store',
    headers: { Range: `bytes=0-${HEADER_BYTES - 1}` },
    redirect: 'error',
    signal: AbortSignal.timeout(LOOKUP_BUDGET_MS),
  });
  const reader = response.body?.getReader();
  if (!reader) return null;

  try {
    if (
      !response.ok ||
      !response.headers.get('content-type')?.startsWith('image/')
    ) {
      return null;
    }

    const header = new Uint8Array(HEADER_BYTES);
    let length = 0;
    while (length < header.length) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, header.length - length);
      header.set(chunk, length);
      length += chunk.length;
      const size = readImageSize(header.buffer.slice(0, length));
      if (size) return size.width / size.height;
    }
    return null;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

const getCachedCoverAspect = unstable_cache(
  readCoverAspect,
  ['public-shelf-cover-aspect-v1'],
  { revalidate: 7 * 24 * 60 * 60 }
);

/** 공개 앞표지만 조회하고 책장이 표지 서버 사정으로 오래 기다리지 않게 한다. */
export async function getShelfCoverAspects(books: readonly Book[]) {
  const sources = new Map<string, string[]>();
  for (const book of books) {
    if (
      !book.is_public ||
      book.is_masked ||
      !isTopRated(book.rating, book.is_life_book)
    ) {
      continue;
    }
    const { src } = toCoverSource(book);
    const url = coverHeaderUrl(src);
    if (!url) continue;
    const ids = sources.get(url);
    if (ids) {
      ids.push(book.id);
    } else if (sources.size < MAX_SOURCES) {
      sources.set(url, [book.id]);
    }
  }

  const aspects = new Map<string, number>();
  if (!sources.size) return aspects;

  const queue = sources.entries();
  let expired = false;
  async function lookup() {
    for (const [url, ids] of queue) {
      if (expired) break;
      const aspect = await getCachedCoverAspect(url).catch(() => null);
      if (expired) break;
      if (aspect) for (const id of ids) aspects.set(id, aspect);
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, LOOKUP_BUDGET_MS);
      }),
      Promise.all(
        Array.from(
          { length: Math.min(sources.size, LOOKUP_CONCURRENCY) },
          lookup
        )
      ),
    ]);
  } finally {
    expired = true;
    clearTimeout(timer);
  }
  return aspects;
}
