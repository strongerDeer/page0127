import { createHash } from 'node:crypto';

import type { ConnectionQuote } from './connection';

function hash(input: unknown) {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}

export function quoteVersions(quotes: ConnectionQuote[]) {
  const versions = quotes.map((q) =>
    hash(['text-embedding-3-small:256', q.id, q.isbn, q.text])
  );
  return { versions, version: hash(['gpt-6-luna:v1', versions]) };
}
