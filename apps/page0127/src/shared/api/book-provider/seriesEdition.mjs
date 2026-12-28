/** @param {unknown} value */
const clean = (value) =>
  typeof value === 'string' ? value.normalize('NFKC').trim() : '';

const leadingRevision =
  /^(?:[\[(]\s*(?:개정판|재판)\s*[\])]\s*|(?:개정판|재판)\s+)/u;
const trailingRevision =
  /(?:\s*[\[(]\s*(?:개정판|재판)\s*[\])]|\s+(?:개정판|재판))$/u;

/** @param {unknown} value */
export function seriesEditionLabel(value) {
  const label = clean(value);
  const base = label
    .replace(leadingRevision, '')
    .replace(trailingRevision, '')
    .trim();
  return { base, revised: base !== label };
}

/** @param {unknown} value */
export function seriesEvidenceKey(value) {
  return clean(value).toLowerCase().replace(/\s+/gu, ' ');
}

/** @param {unknown} value */
export function isSeriesBundle(value) {
  return /합본(?:판)?(?=$|[^\p{L}\p{N}])|(?:^|[\s[(])세트(?=$|[^\p{L}\p{N}])|(?:^|[^\d])\d{1,3}\s*권?\s*[-~–—]\s*\d{1,3}(?!\d)|전\s*\d+\s*권/u.test(
    clean(value)
  );
}

/** @param {unknown} value */
export function isOtherSeriesFormat(value) {
  return /(?:완전판|애장판|신장판|한정판|특별판|옴니버스|컬렉터스\s*에디션)(?=$|[^\p{L}\p{N}])/u.test(
    clean(value)
  );
}

/** @param {unknown} value */
export function numberedSeriesTitle(value) {
  const edition = seriesEditionLabel(value);
  const title = edition.base.replace(/\s*[\[(]\s*완결\s*[\])]$/u, '');
  const parts = /^(.*?)[\s(]*(?:제\s*|vol\.?\s*)?(\d{1,4})\s*권?\s*\)?$/iu.exec(
    title
  );
  if (!parts) return null;
  const prefix = seriesEditionLabel(parts[1]);
  const volume = Number(parts[2]);
  return prefix.base && volume > 0
    ? { name: prefix.base, volume, revised: edition.revised || prefix.revised }
    : null;
}

/**
 * Match one identified ISBN against an already verified volume, using the
 * catalog's publisher, author and explicitly numbered title for both.
 * @param {{title?: string, author?: string, series_publisher?: string, series_name?: string, series_volume?: number, series_provider_id?: number}} original
 * @param {{title?: string, author?: string, publisher?: string}} edition
 */
export function matchNumberedCatalogEdition(original, edition) {
  if (
    !original.series_provider_id ||
    !original.series_name ||
    !original.series_volume ||
    [original.title, edition.title, original.series_name].some(
      (value) => isSeriesBundle(value) || isOtherSeriesFormat(value)
    )
  )
    return null;

  const publisher = seriesEvidenceKey(original.series_publisher);
  const author = seriesEvidenceKey(original.author);
  const oldTitle = numberedSeriesTitle(original.title);
  const newTitle = numberedSeriesTitle(edition.title);
  if (
    !publisher ||
    !author ||
    publisher !== seriesEvidenceKey(edition.publisher) ||
    author !== seriesEvidenceKey(edition.author) ||
    !oldTitle ||
    !newTitle ||
    original.series_volume !== oldTitle.volume ||
    oldTitle.volume !== newTitle.volume ||
    seriesEvidenceKey(oldTitle.name) !== seriesEvidenceKey(newTitle.name)
  )
    return null;

  return {
    id: original.series_provider_id,
    name: original.series_name,
    volume: original.series_volume,
  };
}
