import { BINGO_COOKIE, validId } from '@/entities/reader-bingo/moments';
import { bingoSource, threadCode } from '@/entities/reader-bingo/sources';

let revision = 0;

// No login or profile ID. Without first-party cookies, play and download still work.
export function recordSelection(
  version: number,
  marked: boolean[] | null,
  download = false
) {
  if (!version) return;
  try {
    const hasId = () =>
      document.cookie
        .split('; ')
        .some(
          (pair) =>
            pair.startsWith(BINGO_COOKIE + '=') && validId(pair.split('=')[1])
        );
    if (!hasId()) {
      document.cookie =
        BINGO_COOKIE +
        '=' +
        crypto.randomUUID() +
        '; Path=/; SameSite=Lax; Max-Age=2592000' +
        (location.protocol === 'https:' ? '; Secure' : '');
      if (!hasId()) return;
    }
    revision = Math.max(revision + 1, Date.now() * 1000);
    const selection =
      marked?.reduce((bits, on, i) => (on ? bits | (1 << i) : bits), 0) ?? null;
    const source = bingoSource(location.search, document.referrer);
    const post =
      source === 'threads'
        ? threadCode(new URLSearchParams(location.search).get('post'))
        : null;
    void fetch('/api/book-bingo', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        version,
        selection,
        source,
        post,
        revision,
        download: download ? crypto.randomUUID() : null,
      }),
    }).catch(() => {
      /* Analytics must never block a download. */
    });
  } catch {
    /* Storage may be blocked by the browser. */
  }
}
