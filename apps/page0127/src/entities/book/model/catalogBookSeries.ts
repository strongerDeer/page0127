import {
  isOtherSeriesFormat,
  isSeriesBundle,
  numberedSeriesTitle,
  seriesEditionLabel,
  seriesEvidenceKey,
} from '@/shared/api/book-provider/seriesEdition.mjs';

import { verifiedBookSeries } from './verifiedBookSeries';

import type { Book } from '../types';

type CatalogSeries = NonNullable<Book['catalog_series']>;

type EditionEvidence = {
  revised: boolean;
  keys: string[];
};

type SeriesOrder = {
  name: string;
  key: string;
  alias?: string;
  hasProviderId: boolean;
  volume?: number;
  edition?: EditionEvidence;
};

const normalized = (name: string) =>
  name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

function knownSeriesName(publisher: string, name: string) {
  if (
    ['대원', '대원씨아이', '대원씨아이만화'].includes(publisher) &&
    ['나루토', 'naruto나루토', '나루토naruto', '대원씨아이나루토'].includes(
      name
    )
  )
    return '대원씨아이 나루토';
  if (
    publisher === '민음사' &&
    ['세계문학전집', '민음사세계문학전집'].includes(name)
  )
    return '민음사 세계문학전집';
  if (
    publisher === '열린책들' &&
    ['세계문학', '열린책들세계문학'].includes(name)
  )
    return '열린책들 세계문학';
  if (
    publisher === '위키북스' &&
    ['ux시리즈', 'ux디자인시리즈', 'ux디자인', '위키북스ux시리즈'].includes(
      name
    )
  )
    return '위키북스 UX 시리즈';
  if (
    ['인사이트', '인사이트insight'].includes(publisher) &&
    ['uxinsight', 'uxinsight시리즈', '인사이트uxinsight시리즈'].includes(name)
  )
    return '인사이트 UX insight 시리즈';
}

function editionEvidence(series: CatalogSeries): EditionEvidence | undefined {
  const { title, author, series_volume: volume } = series;
  if (series.series_provider_id === null || !title || !author || !volume)
    return undefined;

  const label = seriesEditionLabel(series.series_name);
  const work = seriesEditionLabel(title);
  const normalizedLabel = seriesEvidenceKey(label.base);
  const publisher = seriesEvidenceKey(series.series_publisher);
  const creator = seriesEvidenceKey(author);
  if (!normalizedLabel || !publisher || !creator || !work.base)
    return undefined;

  const numbered = numberedSeriesTitle(title);
  const directTitle =
    numbered && seriesEvidenceKey(numbered.name) === normalizedLabel;
  if (directTitle && numbered.volume !== volume) return undefined;
  const scope = [publisher, normalizedLabel, creator];
  const keys = [
    JSON.stringify([
      ...scope,
      seriesEvidenceKey(directTitle ? numbered.name : work.base),
      volume,
    ]),
  ];
  // A numbered title that is itself the official series title proves the
  // series and creator even when the shelf has a different volume of the other edition.
  if (directTitle) keys.push(JSON.stringify(scope));
  return {
    revised: label.revised || work.revised || Boolean(numbered?.revised),
    keys,
  };
}

export function catalogBookSeries(book: Book): SeriesOrder | undefined {
  if (book.is_masked) return undefined;
  const known = verifiedBookSeries(book.isbn);
  if (known)
    return {
      ...known,
      key: known.name,
      alias: undefined,
      hasProviderId: false,
    };

  const series = book.catalog_series;
  if (!series?.series_name || !series.series_publisher) return undefined;
  if (isSeriesBundle(series.series_name) || isSeriesBundle(series.title))
    return undefined;
  const publisher = normalized(series.series_publisher);
  const seriesLabel = normalized(series.series_name);
  if (isOtherSeriesFormat(series.series_name)) {
    if (series.title && !isOtherSeriesFormat(series.title)) return undefined;
    return {
      name: series.series_publisher + ' ' + series.series_name,
      key: JSON.stringify([publisher, seriesLabel, series.series_provider_id]),
      hasProviderId: series.series_provider_id !== null,
      volume: series.series_volume ?? undefined,
    };
  }
  if (isOtherSeriesFormat(series.title)) return undefined;
  const knownName = knownSeriesName(
    publisher,
    normalized(seriesEditionLabel(series.series_name).base)
  );
  const name =
    knownName ??
    (seriesLabel.startsWith(publisher)
      ? series.series_name
      : series.series_publisher + ' ' + series.series_name);
  return {
    name,
    alias: knownName ? undefined : JSON.stringify([publisher, seriesLabel]),
    hasProviderId: series.series_provider_id !== null,
    key:
      knownName ??
      JSON.stringify([publisher, series.series_provider_id ?? seriesLabel]),
    volume: series.series_volume ?? undefined,
    edition: knownName ? undefined : editionEvidence(series),
  };
}

/** Join different provider series IDs only when a unique original has matching catalog evidence. */
export function catalogEditionLinks(
  seriesEntries: (SeriesOrder | undefined)[]
) {
  const originals = new Set<string>();
  const originalKeys = new Map<string, Set<string>>();
  const revisions = new Map<string, Set<string>>();
  for (const series of seriesEntries) {
    if (!series?.edition) continue;
    if (series.edition.revised) {
      const proofs = revisions.get(series.key) ?? new Set<string>();
      for (const key of series.edition.keys) proofs.add(key);
      revisions.set(series.key, proofs);
    } else {
      originals.add(series.key);
      for (const key of series.edition.keys) {
        const matches = originalKeys.get(key) ?? new Set<string>();
        matches.add(series.key);
        originalKeys.set(key, matches);
      }
    }
  }

  const links = new Map<string, string>();
  for (const [revision, keys] of revisions) {
    // A provider group already containing ordinary editions keeps its identity.
    if (originals.has(revision)) continue;
    const matches = new Set<string>();
    for (const key of keys) {
      for (const original of originalKeys.get(key) ?? []) matches.add(original);
    }
    if (matches.size === 1) {
      const [original] = matches;
      links.set(revision, original);
    }
  }
  return links;
}
