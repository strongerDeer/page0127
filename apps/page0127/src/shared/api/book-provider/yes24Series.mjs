/** @param {unknown} value */
const clean = (value) =>
  typeof value === 'string' ? value.normalize('NFKC').trim() : '';

/** @param {string} value */
const nameKey = (value) => value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * YES24 supplies membership and a series ID, not a volume field.
 * Use a volume only when the official label includes it or the title is
 * exactly the official series name followed by a single book number.
 * @param {unknown} raw
 * @param {unknown} rawTitle
 * @returns {{id: number, name: string, volume: number | null} | null}
 */
export function readYes24Series(raw, rawTitle) {
  const title = clean(rawTitle);
  if (
    !Array.isArray(raw) ||
    /(?:^|[\s[(])(?:세트|합본)(?=$|[\s)\]])|\d\s*[~–]\s*\d/u.test(title)
  )
    return null;
  const titleParts =
    /^(.*?)[\s(]*(?:제\s*|vol\.?\s*)?(\d{1,3})\s*권?\s*\)?(?:\s*[(\[]\s*(?:완결|개정판|재판)\s*[)\]])?$/iu.exec(
      title
    );
  const memberships = new Map();
  for (const membership of raw) {
    const id = membership?.seriesId;
    const label = clean(membership?.seriesName);
    if (!Number.isSafeInteger(id) || id <= 0 || !label || label.length > 200)
      continue;
    const labeledVolume =
      /^(.*?)\s*(?:[-–]\s*(\d{1,4})|\s+제?\s*(\d{1,4})\s*권)$/u.exec(label);
    const name = (labeledVolume?.[1] ?? label).trim();
    if (!name || !nameKey(name)) continue;
    const matchesTitle = Boolean(
      titleParts?.[1] && nameKey(titleParts[1]) === nameKey(name)
    );
    const volume = Number(
      labeledVolume?.[2] ??
        labeledVolume?.[3] ??
        (matchesTitle ? titleParts?.[2] : null)
    );
    const candidate = {
      id,
      name,
      volume: volume > 0 ? volume : null,
      matchesTitle,
    };
    const previous = memberships.get(id);
    if (
      previous &&
      (previous.name !== name || previous.volume !== candidate.volume)
    )
      return null;
    memberships.set(id, candidate);
  }
  const candidates = [...memberships.values()];
  const matches = candidates.filter(({ matchesTitle }) => matchesTitle);
  const selected =
    candidates.length === 1
      ? candidates[0]
      : matches.length === 1
        ? matches[0]
        : null;
  return selected
    ? { id: selected.id, name: selected.name, volume: selected.volume }
    : null;
}

/**
 * Database patch for an exact, successful YES24 item lookup.
 * @param {{id: number | null, name: string, volume: number | null} | null | undefined} series
 * @param {unknown} rawPublisher
 */
export function providerSeriesColumns(series, rawPublisher) {
  const publisher = clean(rawPublisher);
  const verified = publisher && publisher.length <= 200 ? series : null;
  return {
    series_name: verified?.name ?? null,
    series_publisher: verified ? publisher : null,
    series_volume: verified?.volume ?? null,
    series_provider_id: verified?.id ?? null,
    series_checked_at: new Date().toISOString(),
  };
}
