import { revalidateTag, unstable_cache } from 'next/cache';

import { createHash } from 'node:crypto';

import { toCoverSource } from '../model/coverSource';
import { isMinumSeries } from '../model/shelfDimensions';
import { allowedSource, smallShelfCover } from '../model/shelfImageSource';
import { toSpineSource } from '../model/spineSource';
import { analyzeShelfSpine, coverSpineColor } from './analyzeSpine';
import { recentShelfMetadata } from './recentShelfMetadata';
import initialSpines from './shelfSpineProfiles.json';

import type { SpineProfile } from '../model/spinePresentation';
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
> & { isbn?: string | null };
// 공개 책등의 첫 로딩용 수치만 사용한다. URL이 바뀌면 이전 판본의 값을 물려받지 않는다.
// 2026-12-21 공개 원본 519개와 대체본 2개. 키는 toSpineSource 주소 해시,
// 값은 원본 폭·높이와 spinePixels에서 얻은 안전한 배경색·하단색·경계 비율이다.
const initial: Record<string, (string | number)[]> = initialSpines;
const keyOf = (src: string) =>
  createHash('sha256').update(src).digest('hex').slice(0, 24);
function initialProfile(src: string): SpineProfile | undefined {
  const tuple = initial[keyOf(src)];
  if (!tuple) return;
  const [width, height, color, lower, split] = tuple;
  const sides =
    typeof color === 'string'
      ? {
          color,
          ...(typeof lower === 'string' && typeof split === 'number'
            ? { lower, split }
            : {}),
        }
      : undefined;
  return {
    aspect: Number(width) / Number(height),
    ...(sides ? { sides } : {}),
  };
}
function applyProfile(book: Candidate, profile: SpineProfile) {
  book.shelf_spine = isMinumSeries(book.isbn)
    ? { aspect: profile.aspect }
    : profile;
}
const MAX_BYTES = 256 * 1024;
const BUDGET_MS = 500;

function coverUrl(book: Candidate) {
  const { src } = toCoverSource(book);
  return smallShelfCover(src) ?? null;
}

const recent = recentShelfMetadata<SpineProfile | string>();
const fixedImage = (src: string) =>
  src.startsWith('https://image.yes24.com/') ||
  /\/provided-spines\/\d+\/[\da-f]{16}\./.test(src);

const tagFor = (src: string) => 'shelf-photo-' + keyOf(src);
function inspect(url: string, kind: 'spine' | 'cover') {
  return unstable_cache(
    async () => {
      const response = await fetch(url, {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(3500),
      });
      const reader = response.body?.getReader();
      if (!reader) return null;
      try {
        if (!response.ok) throw new Error('책등 이미지 응답 실패');
        if (
          !/^image\/(jpeg|png|webp)\b/i.test(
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
        return kind === 'cover'
          ? coverSpineColor(image)
          : analyzeShelfSpine(image);
      } finally {
        await reader.cancel().catch(() => {});
      }
    },
    ['shelf-spine-profile-v3', url, kind],
    { revalidate: 24 * 3600, tags: [tagFor(url)] }
  )();
}

type WrittenBook = Pick<
  Candidate,
  'is_public' | 'spine_image' | 'provider_item_id'
>;
// 공개로 저장된 행만 사용한다. 저장 응답 후 미리 읽어 새 책도 첫 화면에서 비율을 얻는다.
export async function warmSpineProfile(book: WrittenBook, replace = false) {
  if (!book.is_public || !book.spine_image) return;
  const { src } = toSpineSource(book);
  if (!src || !allowedSource(src)) return;
  if (replace) {
    recent.delete('spine' + src);
    revalidateTag(tagFor(src), { expire: 0 });
  }
  await inspect(src, 'spine').catch(() => null);
}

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
    // 사용자 제공 책등으로 누락된 국내판 37권만 보완한다. 등록된 원본을 우선한다.
    if (
      !book.spine_image &&
      (book.isbn
        ? book.isbn === '9791136298201'
        : book.provider_item_id === '2664950')
    ) {
      book.spine_image = '/images/book-spines/naruto-37.png';
      book.shelf_spine = { aspect: 27 / 400 };
      continue;
    }
    // 교체 뒤 이전 URL의 분석값을 재사용하지 않는다.
    delete book.shelf_spine;
    const { src, fallbackSrc } = toSpineSource(book);
    if (src && allowedSource(src)) {
      const seed = initialProfile(src);
      // 서점에 앞표지만 있는 판본은 저장된 대체 사진의 비율로 먼저 배치한다.
      const placeholder =
        seed ??
        (fallbackSrc && allowedSource(fallbackSrc)
          ? initialProfile(fallbackSrc)
          : undefined);
      if (placeholder) applyProfile(book, placeholder);
      // 상품별 서점 사진과 해시 파일은 고정 주소다. 덮어쓸 수 있는 사본은 캐시를 재확인한다.
      if (!seed || !fixedImage(src)) enqueue(book, src, 'spine');
    } else enqueue(book, coverUrl(book), 'cover');
  }
  if (!groups.size) return;
  const entries = groups.values();
  let expired = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  async function worker() {
    for (const entry of entries) {
      const { src, kind, books: group } = entry;
      if (expired) break;
      const key = kind + src;
      const cached = recent.get(key);
      const profile = cached ?? (await inspect(src, kind).catch(() => null));
      if (!cached && profile && fixedImage(src)) recent.set(key, profile);
      if (expired) break;
      if (typeof profile === 'string') entry.color = profile;
      for (const book of group) {
        if (typeof profile === 'string') book.shelf_spine_color = profile;
        else if (profile) applyProfile(book, profile);
        else if (kind === 'spine' && !book.shelf_spine)
          enqueue(book, coverUrl(book), 'cover');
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
