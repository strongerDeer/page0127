import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { sortLibraryByCatalog } from './catalogSort';

describe('sortLibraryByCatalog', () => {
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

  it('uses the verified Naruto editions and keeps unverified entries stable at the end', () => {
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
    const masked = createTestBook({ isbn: '9788937460449', is_masked: true });
    const books = [otherEdition, n10, samePublisher, numberInTitle, n2, masked];

    expect(sortLibraryByCatalog(books, 'series')).toEqual([
      n2,
      n10,
      otherEdition,
      samePublisher,
      numberInTitle,
      masked,
    ]);
    expect(books[0]).toBe(otherEdition);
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
