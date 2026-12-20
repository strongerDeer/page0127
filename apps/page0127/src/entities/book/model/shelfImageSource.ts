import { parseYes24CoverItemId, toYes24CoverBase } from '@repo/ui';

export function smallShelfCover(src?: string | null) {
  const id = parseYes24CoverItemId(src);
  return id ? toYes24CoverBase(id) + '/M' : src;
}

export function allowedSource(src: string) {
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
