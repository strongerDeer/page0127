import {
  buildYes24CoverUrl,
  buildYes24SpineUrl,
} from '@/shared/api/book-provider/yes24Image';

import { shelfHeightMm } from '@/entities/book/model/shelfHeight';

import {
  CATEGORY_SORT,
  orderByCategory,
} from '@/features/stats/model/orderByCategory';

import { recommendedBooks } from './recommendedBooks';

import type { Book } from '@/entities/book';

export type RecommendedCatalogBook = Pick<
  Book,
  | 'id'
  | 'author'
  | 'category'
  | 'cover_image'
  | 'spine_image'
  | 'provider_item_id'
  | 'thickness_mm'
> & {
  source: string | null;
  height_mm: number | null;
  width_mm: number | null;
};

export type WishlistRecommendation = RecommendedCatalogBook & {
  title: string;
};

const titleKey = (title: string) =>
  title.normalize('NFKC').trim().replace(/\s+/g, ' ');

export const distinctWishlistRecommendations = (
  books: WishlistRecommendation[]
) => {
  const catalogIds = new Set(
    recommendedBooks.flatMap(({ editions }) =>
      (editions ?? []).map(({ catalogId }) => catalogId)
    )
  );
  const titles = new Set(
    recommendedBooks.map(({ title }) => titleKey(title.split(' · ')[0]))
  );
  const yes24Items = new Set(
    recommendedBooks.flatMap(({ editions, yes24 }) => [
      ...(editions ?? []).map(({ yes24ItemId }) => yes24ItemId),
      ...(yes24 ? [yes24.itemId] : []),
    ])
  );
  return books.filter(({ id, title, source, provider_item_id }) => {
    const key = titleKey(title);
    const yes24Item = source === 'yes24' ? provider_item_id : null;
    if (
      catalogIds.has(id) ||
      titles.has(key) ||
      (yes24Item && yes24Items.has(yes24Item))
    ) {
      return false;
    }
    catalogIds.add(id);
    titles.add(key);
    if (yes24Item) yes24Items.add(yes24Item);
    return true;
  });
};

type RecommendedVolume = {
  id: string;
  title: string;
  href: string | null;
  label?: string;
  author: string | null;
  category: string | null;
  cover_image: string | null;
  spine_image: string | null;
  provider_item_id: string | null;
  thickness_mm: number | null;
  shelf_height_mm?: number;
  is_public: true;
  is_life_book: false;
  rating: null;
  read_count: number;
};

type RecommendedEntry = RecommendedVolume & {
  rank: number;
  editions: RecommendedVolume[];
};

export const buildRecommendedShelf = (
  catalog: RecommendedCatalogBook[] | null,
  wishlist: readonly WishlistRecommendation[] = []
): RecommendedEntry[] => {
  const byId = new Map(
    [...(catalog ?? []), ...wishlist].map((book) => [book.id, book])
  );
  const recommendations = [
    ...recommendedBooks,
    ...wishlist.map(({ id: catalogId, title, provider_item_id }) => ({
      title,
      yes24: undefined,
      editions: [
        { catalogId, yes24ItemId: provider_item_id, label: undefined },
      ],
    })),
  ];
  return recommendations.map(({ title, editions = [], yes24 }, index) => {
    const id = `recommendation-${index + 1}`;
    const makeVolume = (
      edition?: (typeof editions)[number]
    ): RecommendedVolume => {
      const data = edition && byId.get(edition.catalogId);
      // 승인 목록 조회에 성공했는데 없는 판본은 제목만 남긴다.
      // 조회가 일시 실패했을 때는 편집 시 검증한 기존 링크·표지를 사용할 수 있다.
      const verifiedEdition = data || catalog === null ? edition : undefined;
      const itemId = data
        ? data.source === 'yes24'
          ? data.provider_item_id
          : null
        : (verifiedEdition?.yes24ItemId ?? null);

      return {
        id: edition?.catalogId ?? id,
        title: edition?.label ? `${title} · ${edition.label}` : title,
        label: edition?.label,
        href: verifiedEdition
          ? `/books/info/${verifiedEdition.catalogId}`
          : null,
        author: data?.author ?? null,
        category: data?.category?.trim() || null,
        cover_image: data
          ? data.cover_image
          : itemId
            ? buildYes24CoverUrl(itemId)
            : null,
        spine_image: data?.spine_image ?? null,
        provider_item_id: itemId,
        thickness_mm: data?.thickness_mm ?? null,
        shelf_height_mm: data ? shelfHeightMm(data) : undefined,
        is_public: true,
        is_life_book: false,
        rating: null,
        read_count: 0,
      };
    };

    const volumes = editions.map(makeVolume);
    const mainVolume = volumes[0] ?? {
      ...makeVolume(),
      ...(yes24 && {
        href: `https://www.yes24.com/product/goods/${yes24.itemId}`,
        cover_image: buildYes24CoverUrl(yes24.itemId),
        spine_image: yes24.hasSpine ? buildYes24SpineUrl(yes24.itemId) : null,
        provider_item_id: yes24.itemId,
      }),
    };
    const category =
      volumes.find((volume) => volume.category)?.category ?? null;
    return {
      ...mainVolume,
      id,
      title,
      rank: index + 1,
      category,
      editions:
        volumes.length > 1
          ? volumes.map((volume) => ({ ...volume, category }))
          : [],
    };
  });
};

const titleOrder = new Intl.Collator('ko', { numeric: true });

export const sortRecommendedShelf = (
  entries: RecommendedEntry[],
  option: string
) => {
  const newest = [...entries].reverse();
  switch (option) {
    case 'created_at-asc':
      return entries;
    case 'title-asc':
      return newest.sort((a, b) => titleOrder.compare(a.title, b.title));
    case 'title-desc':
      return newest.sort((a, b) => titleOrder.compare(b.title, a.title));
    case CATEGORY_SORT:
      return [
        ...orderByCategory(newest.filter((book) => book.category !== null)),
        ...newest.filter((book) => book.category === null),
      ];
    default:
      return newest;
  }
};
