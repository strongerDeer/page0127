export const sources = ['banner', 'toc', 'threads', 'other'] as const;
export type BingoSource = (typeof sources)[number];
export const sourceLabels: Record<BingoSource, string> = {
  banner: '메인 배너',
  toc: '메뉴',
  threads: '스레드',
  other: '직접·기타',
};
export const threadsPath = '/book-bingo?from=threads';

export function isBingoSource(value: unknown): value is BingoSource {
  return sources.some((s) => s === value);
}

export const threadPostPath = (code: string) =>
  code === 'general' ? threadsPath : threadsPath + '&post=' + code;

export function threadCode(value: unknown) {
  return typeof value === 'string' && /^[0-9a-f]{12}$/.test(value)
    ? value
    : null;
}

export function postLabel(value: unknown) {
  if (typeof value !== 'string' || /\p{Cc}/u.test(value)) return null;
  const label = value.normalize('NFC').trim().replace(/\s+/g, ' ');
  return label && Array.from(label).length <= 48 ? label : null;
}

// Never send raw referrers, post names or arbitrary query strings.
export function bingoSource(search: string, referrer: string): BingoSource {
  const params = new URLSearchParams(search);
  const from = params.get('from');
  if (isBingoSource(from)) return from;
  if (params.get('utm_source')?.toLowerCase() === 'threads') return 'threads';
  if (referrer) {
    try {
      const { hostname, protocol } = new URL(referrer);
      if (protocol === 'https:' && /(^|\.)threads\.(net|com)$/.test(hostname))
        return 'threads';
    } catch {
      /* Missing or malformed referrers are unattributed. */
    }
  }
  return 'other';
}

// Banners use internal paths. Leave every other destination unchanged.
export function bingoBannerHref(href: string) {
  if (!/^\/book-bingo\/?(?:[?#]|$)/.test(href)) return href;
  const url = new URL(href, 'https://local.invalid');
  url.searchParams.set('from', 'banner');
  return url.pathname + url.search + url.hash;
}
