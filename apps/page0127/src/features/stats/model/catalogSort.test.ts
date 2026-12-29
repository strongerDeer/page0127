import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { sortLibraryByCatalog } from './catalogSort';

import type { Book } from '@/entities/book';

const edition = (
  id: number,
  volume: number,
  title: string,
  overrides: Partial<NonNullable<Book['catalog_series']>> = {}
) =>
  createTestBook({
    catalog_series: {
      series_name: '바다 탐정',
      series_publisher: '가람출판',
      series_volume: volume,
      series_provider_id: id,
      title,
      author: '이윤정',
      ...overrides,
    },
  });

describe('sortLibraryByCatalog', () => {
  it('joins distinct provider groups for a verified numbered revision absent from the ISBN list', () => {
    const two = edition(110, 2, '바다 탐정 2');
    const revised = edition(300, 3, '[개정판] 바다 탐정 제3권');
    const ten = edition(110, 10, '바다 탐정 10');
    expect(sortLibraryByCatalog([ten, revised, two], 'series')).toEqual([
      two,
      revised,
      ten,
    ]);
    expect(new Set([two.isbn, revised.isbn, ten.isbn]).size).toBe(3);
  });

  it('uses a matching numbered work to connect revised editions of a multi-author series', () => {
    const catalog = { series_name: '유리문학선' };
    const old = edition(110, 2, '저녁의 창', catalog);
    const revised = edition(300, 2, '저녁의 창 (개정판)', {
      ...catalog,
      series_name: '유리문학선 (개정판)',
    });
    const ten = edition(110, 10, '겨울 편지', { ...catalog, author: '조정순' });
    expect(sortLibraryByCatalog([ten, old, revised], 'series')).toEqual([
      old,
      revised,
      ten,
    ]);
  });

  it.each([
    ['unmarked homonym', '바다 탐정 3', {}],
    ['different author', '바다 탐정 3 (개정판)', { author: '정우진' }],
    [
      'different publisher',
      '바다 탐정 3 (개정판)',
      { series_publisher: '한강출판' },
    ],
    ['conflicting number', '바다 탐정 8 (개정판)', {}],
    ['missing catalog author', '바다 탐정 3 (개정판)', { author: null }],
    ['masked record', '바다 탐정 3 (개정판)', {}],
  ] as const)(
    'keeps a %s outside the original series group',
    (reason, title, fields) => {
      const two = edition(110, 2, '바다 탐정 2');
      const ten = edition(110, 10, '바다 탐정 10');
      const candidate = {
        ...edition(300, 3, title, fields),
        is_masked: reason === 'masked record',
      };
      expect(sortLibraryByCatalog([ten, candidate, two], 'series')).toEqual([
        two,
        ten,
        candidate,
      ]);
    }
  );

  it('leaves a revision separate when its evidence matches two original provider groups', () => {
    const first = edition(110, 2, '바다 탐정 2');
    const other = edition(200, 10, '바다 탐정 10');
    const revision = edition(300, 3, '바다 탐정 (개정판) 3');
    expect(sortLibraryByCatalog([revision, other, first], 'series')).toEqual([
      first,
      other,
      revision,
    ]);
  });

  it.each([
    '바다 탐정 1~3권 합본',
    '바다 탐정 완전판 2',
    '바다 탐정 1-3권 세트',
  ])('excludes %s even if stored with the original provider group', (title) => {
    const two = edition(110, 2, '바다 탐정 2');
    const ten = edition(110, 10, '바다 탐정 10');
    const otherFormat = edition(110, 1, title);
    expect(sortLibraryByCatalog([ten, otherFormat, two], 'series')).toEqual([
      two,
      ten,
      otherFormat,
    ]);
  });

  it('groups stored metadata for a new series, isolates other editions, and keeps unnumbered books last within it', () => {
    const row = {
      series_name: '처음 나온 시리즈',
      series_publisher: '가람출판',
      series_provider_id: 310,
      series_volume: 2,
    };
    const early = createTestBook({ catalog_series: row });
    const late = createTestBook({
      catalog_series: { ...row, series_volume: 10 },
    });
    const withoutVolume = createTestBook({
      catalog_series: { ...row, series_volume: null },
    });
    const manual = createTestBook({
      catalog_series: { ...row, series_provider_id: null, series_volume: 3 },
    });
    const otherPublisher = createTestBook({
      catalog_series: { ...row, series_publisher: '나무출판' },
    });
    const masked = createTestBook({ catalog_series: row, is_masked: true });
    expect(
      sortLibraryByCatalog(
        [withoutVolume, late, masked, otherPublisher, early, manual],
        'series'
      )
    ).toEqual([early, manual, late, withoutVolume, otherPublisher, masked]);
  });

  it('groups verified editions by publisher and sorts the series number numerically', () => {
    const open227 = createTestBook({ title: '데미안', isbn: '9788932912271' });
    const minum44 = createTestBook({ title: '데미안', isbn: '9788937460449' });
    const minum10 = createTestBook({
      title: '한국 단편 문학선 1',
      isbn: '9788937460104',
    });
    const minum2 = createTestBook({
      title: '변신 이야기 2',
      isbn: '978-89-374-6002-9',
    });
    const open21 = createTestBook({ isbn: '9788932909349' });
    const minum266 = createTestBook({ isbn: '9788937443848' });

    expect(
      sortLibraryByCatalog(
        [open227, minum266, minum44, minum10, open21, minum2],
        'series'
      )
    ).toEqual([minum2, minum10, minum44, minum266, open21, open227]);
  });

  it('groups verified Naruto books and sorts the rest by publisher', () => {
    const n10 = createTestBook({ title: '나루토 10', isbn: '9791168941045' });
    const n2 = createTestBook({ title: '나루토 2', isbn: '9791168941731' });
    const samePublisher = createTestBook({
      title: '82년생 김지영',
      publisher: '민음사',
      isbn: '9788937473135',
    });
    const otherEdition = createTestBook({
      title: '데미안',
      publisher: '열린책들',
      isbn: '9788932924625',
    });
    const numberInTitle = createTestBook({
      title: '나루토 1',
      publisher: '대원',
    });
    const samePublisherAgain = createTestBook({ publisher: ' 민음사 ' });
    const masked = createTestBook({
      isbn: '9788937460449',
      publisher: '가나출판사',
      is_masked: true,
    });
    const noPublisher = createTestBook({ publisher: '  ' });
    const books = [
      otherEdition,
      n10,
      samePublisherAgain,
      samePublisher,
      numberInTitle,
      n2,
      masked,
      noPublisher,
    ];

    expect(sortLibraryByCatalog(books, 'series')).toEqual([
      n2,
      n10,
      numberInTitle,
      samePublisherAgain,
      samePublisher,
      otherEdition,
      masked,
      noPublisher,
    ]);
    expect(books[0]).toBe(otherEdition);
  });

  it('keeps Naruto 49–72 and separated Minum volumes in numeric order', () => {
    const n49 = createTestBook({ isbn: '9791136299505' });
    const n50 = createTestBook({ isbn: '9791168944770' });
    const n64 = createTestBook({ isbn: '9791168944848' });
    const n68 = createTestBook({ isbn: '9791168944879' });
    const n72 = createTestBook({ isbn: '9791168944916' });
    const m46 = createTestBook({ isbn: '9788937460463' });
    const m58 = createTestBook({ isbn: '9788937460586' });
    const m160 = createTestBook({ isbn: '9788937461606' });
    const m266 = createTestBook({ isbn: '9788937443848' });
    const m278 = createTestBook({ isbn: '9788937462788' });
    const m449 = createTestBook({ isbn: '9788937464492' });
    const minumSet = createTestBook({
      isbn: '9788937460005',
      publisher: '민음사',
    });
    const narutoSet = createTestBook({
      isbn: '9788952811462',
      publisher: '대원',
    });
    const other = createTestBook({
      isbn: '9788937461607',
      publisher: '민음사',
    });

    expect(
      sortLibraryByCatalog(
        [
          n68,
          n50,
          m278,
          n49,
          minumSet,
          m160,
          n72,
          m46,
          n64,
          m266,
          m58,
          m449,
          narutoSet,
          other,
        ],
        'series'
      )
    ).toEqual([
      n49,
      n50,
      n64,
      n68,
      n72,
      m46,
      m58,
      m160,
      m266,
      m278,
      m449,
      narutoSet,
      minumSet,
      other,
    ]);
  });

  it.each(['9791156251019', '9791168944862'])(
    'keeps Naruto volume 66 (%s) in sequence without stored series metadata',
    (isbn) => {
      const n65 = createTestBook({ isbn: '9791168944855' });
      const n66 = createTestBook({ isbn, catalog_series: null });
      const n67 = createTestBook({ isbn: '9791136299369' });
      const n68 = createTestBook({ isbn: '9791168944879' });
      const other = createTestBook({ publisher: '대원' });

      expect(
        sortLibraryByCatalog([n68, other, n67, n66, n65], 'series')
      ).toEqual([n65, n66, n67, n68, other]);
    }
  );

  it('orders the verified Wikibook UX series without absorbing other UX titles', () => {
    const ux9 = createTestBook({ isbn: '9788998139278' });
    const ux23 = createTestBook({ isbn: '9791158394004' });
    const ux26 = createTestBook({ isbn: '9791158395957' });
    const unrelated = createTestBook({
      title: 'UI/UX 실무',
      publisher: '위키북스',
    });
    const otherPublisher = createTestBook({
      title: 'UX 디자인',
      publisher: '에이콘출판',
    });
    const books = [ux26, unrelated, ux23, otherPublisher, ux9];

    expect(sortLibraryByCatalog(books, 'series')).toEqual([
      ux9,
      ux23,
      ux26,
      otherPublisher,
      unrelated,
    ]);
  });

  it('keeps the unnumbered UX insight series together in input order', () => {
    const interfacePatterns = createTestBook({
      isbn: '9788966262991',
      publisher: '인사이트',
    });
    const microinteractions = createTestBook({
      isbn: '9788966261192',
      publisher: '인사이트',
    });
    const contextualDesign = createTestBook({
      isbn: '9788991268456',
      publisher: '인사이트',
    });
    const wikibook = createTestBook({ isbn: '9791158394004' });
    const unrelated = createTestBook({
      title: 'UX 리서치 플레이북',
      isbn: '9788966264292',
      publisher: '인사이트',
    });
    const books = [
      interfacePatterns,
      unrelated,
      contextualDesign,
      wikibook,
      microinteractions,
    ];

    expect(sortLibraryByCatalog(books, 'series')).toEqual([
      wikibook,
      interfacePatterns,
      contextualDesign,
      microinteractions,
      unrelated,
    ]);
  });

  it.each(['publisher', 'author'] as const)(
    'sorts %s in Korean order with stable ties and missing values last',
    (field) => {
      const ha = createTestBook({ [field]: '한강' });
      const gim = createTestBook({ [field]: '  김초엽 ' });
      const sameGim = createTestBook({ [field]: '김초엽'.normalize('NFD') });
      const blank = createTestBook({ [field]: '  ' });
      const missing = createTestBook();
      const masked = createTestBook({ [field]: '가려진 책', is_masked: true });

      expect(
        sortLibraryByCatalog([masked, ha, blank, gim, sameGim, missing], field)
      ).toEqual([gim, sameGim, ha, masked, blank, missing]);
    }
  );
});
