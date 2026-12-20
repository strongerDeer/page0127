import { unstable_cache } from 'next/cache';

import { parseYes24CoverItemId, toYes24CoverBase } from '@repo/ui';

import { toCoverSource } from '../model/coverSource';
import { toSpineSource } from '../model/spineSource';
import { analyzeSpine, coverSpineColor } from './analyzeSpine';

import type { Book } from '../types';

import 'server-only';

type Candidate = Pick<
  Book,
  | 'is_public'
  | 'is_masked'
  | 'spine_image'
  | 'provider_item_id'
  | 'shelf_spine'
  | 'shelf_spine_color'
  | 'cover_image'
>;
const MAX_BYTES = 96 * 1024;
const BUDGET_MS = 500;

function coverUrl(book: Candidate) {
  const { src } = toCoverSource(book);
  const id = parseYes24CoverItemId(src);
  return id ? toYes24CoverBase(id) + '/M' : src;
}
function allowedSource(src: string) {
  if (/^https:\/\/image\.yes24\.com\/goods\/\d+\/(?:SIDE\/L|M)$/.test(src))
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
  async (url: string, kind: 'spine' | 'cover') => {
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
        !/^image\/(jpeg|png)\b/i.test(
          response.headers.get('content-type') ?? ''
        ) ||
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
      const image = bytes.subarray(0, length);
      return kind === 'cover' ? coverSpineColor(image) : analyzeSpine(image);
    } finally {
      await reader.cancel().catch(() => {});
    }
  },
  ['shelf-spine-profile-v2'],
  { revalidate: 7 * 24 * 3600 }
);

/** 공개 이미지 한 장당 한 번만 분석한다. 조회가 늦으면 이번 렌더에서는 기존 칸을 유지한다. */
export async function prepareShelfSpines(books: readonly Candidate[]) {
  const groups = new Map<
    string,
    { src: string; kind: 'spine' | 'cover'; books: Candidate[]; color?: string }
  >();
  const enqueue = (
    book: Candidate,
    src: string | null,
    kind: 'spine' | 'cover'
  ) => {
    if (!src || !allowedSource(src)) return;
    const key = kind + src;
    const existing = groups.get(key);
    if (existing?.color) book.shelf_spine_color = existing.color;
    else if (existing) existing.books.push(book);
    else groups.set(key, { src, kind, books: [book] });
  };
  for (const book of books) {
    if (!book.is_public || book.is_masked) continue;
    const { src } = toSpineSource(book);
    if (src && allowedSource(src)) enqueue(book, src, 'spine');
    else enqueue(book, coverUrl(book), 'cover');
  }
  if (!groups.size) return;
  const entries = groups.values();
  let expired = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  async function worker() {
    for (const entry of entries) {
      const { src, kind, books: group } = entry;
      if (expired) break;
      const profile = await inspect(src, kind).catch(() => null);
      if (expired) break;
      if (typeof profile === 'string') entry.color = profile;
      for (const book of group) {
        if (typeof profile === 'string') book.shelf_spine_color = profile;
        else if (profile) book.shelf_spine = profile;
        else if (kind === 'spine') enqueue(book, coverUrl(book), 'cover');
      }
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
