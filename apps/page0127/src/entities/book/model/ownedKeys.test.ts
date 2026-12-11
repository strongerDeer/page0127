import { describe, expect, it } from 'vitest';

import { buildOwnedFilter, isOwnedBook, toOwnedKeySet } from './ownedKeys';

describe('toOwnedKeySet', () => {
  it('isbn 과 상품번호를 모두 키로 모은다 (빈 값은 뺀다)', () => {
    const set = toOwnedKeySet([
      { isbn: '9788936434120', provider_item_id: '123' },
      { isbn: 'K932435781', provider_item_id: null },
    ]);
    expect([...set].sort()).toEqual(['123', '9788936434120', 'K932435781']);
  });
});

describe('isOwnedBook', () => {
  const owned = toOwnedKeySet([
    { isbn: 'K932435781', provider_item_id: '555' },
  ]);

  it('isbn 이 달라도 상품번호가 같으면 서재에 있는 책이다 (K코드로 담아 둔 책)', () => {
    expect(
      isOwnedBook({ isbn: '9791190000000', providerItemId: '555' }, owned)
    ).toBe(true);
  });

  it('isbn 이 같으면 서재에 있는 책이다', () => {
    expect(
      isOwnedBook({ isbn: 'K932435781', providerItemId: null }, owned)
    ).toBe(true);
  });

  it('둘 다 다르면 없는 책이다', () => {
    expect(
      isOwnedBook({ isbn: '9788936434120', providerItemId: '1' }, owned)
    ).toBe(false);
  });
});

describe('buildOwnedFilter', () => {
  it('isbn·상품번호를 따옴표로 감싸 .or() 조건으로 만든다 (필터 주입 방지)', () => {
    expect(
      buildOwnedFilter([
        { isbn: '9788936434120', providerItemId: '123' },
        { isbn: 'x,user_id.neq.0', providerItemId: null },
      ])
    ).toBe(
      'isbn.in.("9788936434120","x,user_id.neq.0"),provider_item_id.in.("123")'
    );
  });

  it('책이 없으면 null — 조회할 필요가 없다', () => {
    expect(buildOwnedFilter([])).toBeNull();
  });
});
