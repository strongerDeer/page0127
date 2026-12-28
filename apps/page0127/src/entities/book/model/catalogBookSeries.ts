import { verifiedBookSeries } from './verifiedBookSeries';

import type { Book } from '../types';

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

export function catalogBookSeries(book: Book) {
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
  const publisher = normalized(series.series_publisher);
  const seriesLabel = normalized(series.series_name);
  const knownName = knownSeriesName(publisher, seriesLabel);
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
  };
}
