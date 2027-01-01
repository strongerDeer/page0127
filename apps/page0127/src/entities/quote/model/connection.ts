export const CONNECTION_LIMIT = 50;

export type ConnectionQuote = { id: string; isbn: string; text: string };
export type QuoteConnection = {
  first_id: string;
  second_id: string;
  reason: string | null;
};

// The embeddings endpoint returns unit vectors. Only compare across books.
// Let the language model reject even the best candidate when it lacks context.
export function closestPair(
  quotes: ConnectionQuote[],
  vectors: Map<string, number[]>
) {
  let best: [ConnectionQuote, ConnectionQuote] | undefined;
  let max = -Infinity;
  for (const [i, a] of quotes.entries()) {
    const u = vectors.get(a.id);
    if (!u) continue;
    for (const b of quotes.slice(i + 1)) {
      if (a.isbn === b.isbn || a.text.trim() === b.text.trim()) continue;
      const v = vectors.get(b.id);
      if (!v) continue;
      const score = u.reduce((sum, x, j) => sum + x * v[j], 0);
      if (score > max) {
        max = score;
        best = [a, b];
      }
    }
  }
  return best;
}
