import {
  isOtherSeriesFormat,
  isSeriesBundle,
  numberedSeriesTitle,
  seriesEditionLabel,
} from './seriesEdition.mjs';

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
  if (!Array.isArray(raw) || isSeriesBundle(rawTitle)) return null;
  const numbered = numberedSeriesTitle(rawTitle);
  const separatelyNumbered = isOtherSeriesFormat(rawTitle);
  const memberships = new Map();
  for (const membership of raw) {
    const id = membership?.seriesId;
    const label = clean(membership?.seriesName);
    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      !label ||
      label.length > 200 ||
      isSeriesBundle(label)
    )
      continue;
    const labeledVolume =
      /^(.*?)\s*(?:[-–]\s*(\d{1,4})|\s+제?\s*(\d{1,4})\s*권)$/u.exec(label);
    const name = (labeledVolume?.[1] ?? label).trim();
    if (!name || !nameKey(name)) continue;
    const matchesTitle = Boolean(
      numbered &&
      nameKey(numbered.name) === nameKey(seriesEditionLabel(name).base)
    );
    const labelFormat = isOtherSeriesFormat(name);
    if (labelFormat !== separatelyNumbered || (labelFormat && !matchesTitle))
      continue;
    const labeledNumber = Number(labeledVolume?.[2] ?? labeledVolume?.[3]);
    // Conflicting official labels are not a reliable series/volume pair.
    if (
      numbered &&
      labeledNumber > 0 &&
      matchesTitle &&
      numbered.volume !== labeledNumber
    )
      return null;
    const volume = Number(
      labeledVolume?.[2] ??
        labeledVolume?.[3] ??
        (matchesTitle ? numbered?.volume : null)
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
