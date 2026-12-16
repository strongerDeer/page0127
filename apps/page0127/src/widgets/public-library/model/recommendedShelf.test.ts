import { describe, expect, it } from 'vitest';

import { CATEGORY_SORT } from '@/features/stats/model/orderByCategory';

import { recommendedBooks } from './recommendedBooks';
import {
  buildRecommendationPlan,
  buildRecommendedShelf,
  relatedRecommendationSaves,
  sortRecommendedShelf,
} from './recommendedShelf';

import type { RecommendedCatalogBook } from './recommendedShelf';

const catalogBook = (id: string, category: string): RecommendedCatalogBook => ({
  id,
  author: null,
  category,
  source: 'yes24',
  provider_item_id: '147560984',
  cover_image: 'https://example.com/cover.jpg',
  spine_image: 'https://example.com/spine.jpg',
  height_mm: 200,
  width_mm: 125,
  thickness_mm: 20,
});

describe('추천 서재', () => {
  it('추가 순서가 번호를 정하고, 다섯 정렬에서 번호를 유지한다', () => {
    const entries = buildRecommendedShelf([
      catalogBook(
        '38a555b5-dd1d-4fe6-bcab-5c4b6515b3f5',
        '국내도서>소설/시/희곡'
      ),
      catalogBook('240cd436-a9b2-41c5-ad8e-904a1b0f1d80', '기타'),
    ]);
    const collator = new Intl.Collator('ko', { numeric: true });
    const ranks = new Map(entries.map(({ title, rank }) => [title, rank]));
    const titles = entries.map(({ title }) => title);
    const titleOrder = [...titles].sort(collator.compare);
    const ordered = [
      ['created_at-asc', titles],
      ['created_at-desc', [...titles].reverse()],
      ['title-asc', titleOrder],
      ['title-desc', [...titleOrder].reverse()],
      [CATEGORY_SORT, [titles[0], titles[1], ...titles.slice(2).reverse()]],
    ] as const;

    for (const [option, expected] of ordered) {
      const sorted = sortRecommendedShelf(entries, option);
      expect(sorted.map(({ title }) => title)).toEqual(expected);
      expect(sorted.every(({ title, rank }) => ranks.get(title) === rank)).toBe(
        true
      );
    }
  });

  it('확인된 공개 판본의 책등과 두 권 링크를 쓰고 미확정 책은 제목만 남긴다', () => {
    const first = '3c3e59b9-1bc1-4d08-a580-3dc4ba7cee18';
    const second = 'c44b53f7-4a94-4998-b70e-6a89e5ac0329';
    const stranger = 'd04ead09-fb90-4a74-9ffe-c3441e5df1c5';
    const entries = buildRecommendedShelf([
      catalogBook(first, '소설'),
      catalogBook(second, '소설'),
      {
        ...catalogBook(stranger, '소설'),
        provider_item_id: '4827613',
        spine_image: 'https://image.yes24.com/goods/4827613/SIDE/XL',
      },
    ]);
    expect(entries).toHaveLength(recommendedBooks.length);
    expect(new Set(entries.map(({ title }) => title)).size).toBe(
      entries.length
    );
    const grouped = entries.find(({ title }) => title === '곰탕 1·2');
    expect(
      grouped?.editions.map(({ href, label, spine_image }) => [
        href,
        label,
        spine_image,
      ])
    ).toEqual([
      ['/books/info/' + first, '1권', 'https://example.com/spine.jpg'],
      ['/books/info/' + second, '2권', 'https://example.com/spine.jpg'],
    ]);
    expect(entries.find(({ title }) => title === '이방인')).toMatchObject({
      href: '/books/info/' + stranger,
      spine_image: 'https://image.yes24.com/goods/4827613/SIDE/XL',
    });
    expect(entries[0]).toMatchObject({ href: null, cover_image: null });
    expect(buildRecommendedShelf(null)[0]).toMatchObject({
      href: '/books/info/38a555b5-dd1d-4fe6-bcab-5c4b6515b3f5',
      spine_image: null,
    });
  });

  it('위시리스트 추천을 담은 순으로 추가하고 기존 작품이나 판본을 중복 표시하지 않는다', () => {
    const first = {
      ...catalogBook('wishlist-first', '소설'),
      title: '새로 담은 책',
      provider_item_id: 'wishlist-first',
    };
    const second = {
      ...catalogBook('wishlist-second', '인문'),
      title: '또 담은 책',
      source: null,
      provider_item_id: null,
    };
    const wishlist = [
      {
        ...catalogBook('38a555b5-dd1d-4fe6-bcab-5c4b6515b3f5', '소설'),
        title: '같은 판본',
      },
      { ...catalogBook('kokoro', '소설'), title: '마음' },
      {
        ...catalogBook('same-storefront-edition', '소설'),
        title: '쥬디 할머니 - 소설가가 사랑하는 박완서 단편 베스트 10',
        provider_item_id: '172735124',
      },
      first,
      { ...first, id: 'duplicate-title', title: '새로   담은 책' },
      second,
    ];

    const plan = buildRecommendationPlan(wishlist);
    expect(
      plan.slice(recommendedBooks.length).map(({ title }) => title)
    ).toEqual([first.title, second.title]);
    const entries = buildRecommendedShelf(null, wishlist, plan);
    expect(entries).toHaveLength(recommendedBooks.length + 2);
    expect(
      sortRecommendedShelf(entries, 'created_at-desc').slice(0, 2)
    ).toMatchObject([
      {
        title: second.title,
        href: '/books/info/wishlist-second',
        rank: recommendedBooks.length + 2,
      },
      {
        title: first.title,
        href: '/books/info/wishlist-first',
        rank: recommendedBooks.length + 1,
      },
    ]);
  });

  it('같은 판본이 읽고 싶어요에도 있어도 기존 추천을 한 번에 빼고, 새로 담으면 돌아온다', () => {
    const initial = buildRecommendationPlan([]).find(
      ({ title }) => title === '데미안'
    )!;
    const saved = {
      ...catalogBook(initial.editions![0].catalogId, '소설'),
      title: '데미안',
      provider_item_id: initial.editions![0].yes24ItemId ?? null,
      save_key: 'old-save',
    };
    const edits = {
      [initial.id]: {
        hidden: true as const,
        blockedSaves: relatedRecommendationSaves(initial, initial, [saved]),
      },
    };
    expect(buildRecommendationPlan([saved], edits)).toHaveLength(56);
    const readded = buildRecommendationPlan(
      [{ ...saved, save_key: 'new-save' }],
      edits
    );
    expect(readded).toHaveLength(57);
    expect(readded.filter(({ title }) => title === '데미안')).toMatchObject([
      { id: 'wishlist-new-save', rank: 58 },
    ]);
  });

  it('두 권 묶음의 선택한 판본만 바꾸고 순서와 권수는 그대로 유지한다', () => {
    const initial = buildRecommendationPlan([]).find(
      ({ title }) => title === '곰탕 1·2'
    )!;
    const alternate = catalogBook('alternate-volume-two', '소설');
    const plan = buildRecommendationPlan([], {
      [initial.id]: { editions: { 1: alternate.id } },
    });
    const books = buildRecommendedShelf(
      [catalogBook(initial.editions![0].catalogId, '소설'), alternate],
      [],
      plan
    );
    expect(books).toHaveLength(57);
    const result = books.find(({ id }) => id === initial.id);
    expect(result?.rank).toBe(initial.rank);
    expect(result?.editions.map(({ href, label }) => [href, label])).toEqual([
      ['/books/info/' + initial.editions![0].catalogId, '1권'],
      ['/books/info/' + alternate.id, '2권'],
    ]);
  });

  it('번호가 신규 위시리스트와 중복 판본 때문에 건너뛰지 않는다', () => {
    const original = buildRecommendationPlan([]).find(
      ({ title }) => title === '데미안'
    )!;
    const duplicate = {
      ...catalogBook(original.editions![0].catalogId, '소설'),
      title: '데미안',
      save_key: 'duplicate',
    };
    const newBook = {
      ...catalogBook('new', '소설'),
      provider_item_id: 'new',
      title: '새 책',
      save_key: 'new',
    };
    const result = buildRecommendationPlan([duplicate, newBook]);
    expect(result.at(-1)).toMatchObject({ id: 'wishlist-new', rank: 58 });
  });

  it('완독 상태와 별도로 담은 책을 자동으로 담은 책과 시간 순으로 섞고, 같은 책은 한 번만 보여 준다', () => {
    const older = {
      ...catalogBook('older', '소설'),
      title: '먼저 담은 추천',
      provider_item_id: 'older',
      added_at: '2026-12-15T04:00:00+00:00',
    };
    const same = {
      ...catalogBook('recent', '소설'),
      title: '독서 기록이 있는 책',
      provider_item_id: 'recent',
      added_at: '2026-12-16T04:00:00+00:00',
    };
    const plan = buildRecommendationPlan([older, same], {
      'added-completed': {
        addition: {
          book: { title: same.title, editions: [{ catalogId: same.id }] },
          at: '2026-12-15T05:00:00.000Z',
        },
      },
    });
    expect(plan.slice(-2)).toMatchObject([
      { id: 'wishlist-older', rank: 58 },
      { id: 'added-completed', title: same.title, rank: 59 },
    ]);
  });

  it('읽고 싶어요에도 저장된 소금혁명을 한 번만 표시하고 page0127 상세와 연결한다', () => {
    const salt = {
      ...catalogBook('3be38b5f-7b73-4748-8b4c-5196362c4cf8', '건강'),
      title: '소금혁명! 환자의 반란',
      provider_item_id: '125793049',
      isbn: '9791193607251',
    };
    const books = buildRecommendedShelf([salt], [salt]);
    expect(books.filter(({ title }) => title === salt.title)).toMatchObject([
      {
        href: '/books/info/' + salt.id,
        provider_item_id: salt.provider_item_id,
      },
    ]);
  });

  it('최근 추천의 승인된 같은 ISBN을 서점 링크보다 우선한다', () => {
    const targets = recommendedBooks.filter(({ yes24 }) => Boolean(yes24));
    expect(targets).toHaveLength(9);
    const catalog = targets.flatMap(({ yes24 }, index) =>
      yes24
        ? [
            {
              ...catalogBook('native-' + index, '소설'),
              isbn: yes24.isbn,
              provider_item_id: yes24.itemId,
            },
          ]
        : []
    );
    const shelf = buildRecommendedShelf(catalog);
    expect(
      targets.map(
        ({ title }) => shelf.find((book) => book.title === title)?.href
      )
    ).toEqual(catalog.map(({ id }) => '/books/info/' + id));
  });

  it('카탈로그에 없는 책은 확인한 서점 판본의 상세와 책등을 연결한다', () => {
    const entries = buildRecommendedShelf([]);
    expect(entries.find(({ title }) => title === '쥬디 할머니')).toMatchObject({
      href: 'https://www.yes24.com/product/goods/172735124',
      cover_image: 'https://image.yes24.com/goods/172735124/XL',
      spine_image: 'https://image.yes24.com/goods/172735124/SIDE/XL',
    });
    expect(entries.find(({ title }) => title === '위로의 책')).toMatchObject({
      href: 'https://www.yes24.com/product/goods/112198223',
      spine_image: null,
    });
  });
});
