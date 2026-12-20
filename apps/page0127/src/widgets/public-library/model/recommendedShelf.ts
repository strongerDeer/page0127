import {
  buildYes24CoverUrl,
  buildYes24SpineUrl,
} from '@/shared/api/book-provider/yes24Image';

import { editionDimensions } from '@/entities/book/model/shelfDimensions';
import {
  displayHeightMm,
  mostFrequentSize,
} from '@/entities/book/model/shelfHeight';

import {
  CATEGORY_SORT,
  orderByCategory,
} from '@/features/stats/model/orderByCategory';

import { recommendedBooks } from './recommendedBooks';

import type { Recommendation } from './recommendedBooks';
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
  page_count?: number | null;
  isbn?: string;
  height_mm: number | null;
  width_mm: number | null;
};

export type WishlistRecommendation = RecommendedCatalogBook & {
  title: string;
  save_key?: string;
  added_at?: string;
};

export type RecommendationEdit = {
  addition?: {
    book: Recommendation;
    at: string;
  };
  editions?: Record<string, string>;
  hidden?: true;
  blockedSaves?: string[];
};

export type RecommendationEdits = Record<string, RecommendationEdit>;

export type RecommendationSnapshot = {
  revision: number;
  edits: RecommendationEdits;
  wishlist: WishlistRecommendation[];
};

export type RecommendationPlanItem = Recommendation & {
  id: string;
  rank: number;
};

const titleKey = (title: string) =>
  title.normalize('NFKC').trim().replace(/\s+/g, ' ');

const wishlistKey = (book: WishlistRecommendation) => book.save_key ?? book.id;

const recommendationKeys = ({ title, editions, yes24 }: Recommendation) => [
  'title:' + titleKey(title.split(' · ')[0]),
  ...(editions ?? []).flatMap(({ catalogId, yes24ItemId }) => [
    'catalog:' + catalogId,
    ...(yes24ItemId ? ['yes24:' + yes24ItemId] : []),
  ]),
  ...(yes24 ? ['yes24:' + yes24.itemId] : []),
];

export const alreadyRecommended = (
  next: Recommendation,
  plan: RecommendationPlanItem[]
) => {
  const identities = new Set(recommendationKeys(next));
  return plan.some((book) =>
    recommendationKeys(book).some((key) => identities.has(key))
  );
};

const toWishlistItem = (book: WishlistRecommendation): Recommendation => ({
  title: book.title,
  editions: [
    {
      catalogId: book.id,
      yes24ItemId: book.source === 'yes24' ? book.provider_item_id : null,
    },
  ],
});

export const relatedRecommendationSaves = (
  book: Recommendation,
  original: Recommendation,
  wishlist: WishlistRecommendation[]
) => {
  const keys = new Set([
    ...recommendationKeys(book),
    ...recommendationKeys(original),
  ]);
  return wishlist
    .filter((candidate) =>
      recommendationKeys(toWishlistItem(candidate)).some((key) => keys.has(key))
    )
    .map(wishlistKey);
};

const applyEdit = (
  source: Recommendation,
  edit: RecommendationEdit | undefined
): Recommendation => {
  if (!edit?.editions) return source;
  const editions = (source.editions ?? []).map((edition, index) => {
    const catalogId = edit.editions?.[index];
    return catalogId ? { catalogId, label: edition.label } : edition;
  });
  if (editions.length === 0 && edit.editions[0]) {
    editions.push({ catalogId: edit.editions[0], label: undefined });
  }
  return { ...source, editions, yes24: undefined };
};

export const buildRecommendationPlan = (
  wishlist: WishlistRecommendation[],
  edits: RecommendationEdits = {}
): RecommendationPlanItem[] => {
  const displayed = new Map<string, RecommendationPlanItem>();
  const seen = new Set<string>();
  const blockedSaves = new Set(
    Object.values(edits).flatMap(({ blockedSaves }) => blockedSaves ?? [])
  );

  const add = (source: Recommendation, id: string, rank: number) => {
    const edit = edits[id];
    if (edit?.hidden) return;
    const book = applyEdit(source, edit);
    displayed.set(id, { ...book, id, rank });
    for (const key of [
      ...recommendationKeys(source),
      ...recommendationKeys(book),
    ]) {
      seen.add(key);
    }
  };

  recommendedBooks.forEach((book, index) => {
    add(book, 'recommendation-' + (index + 1), index + 1);
  });
  const newBooks = [
    ...wishlist
      .filter((book) => !blockedSaves.has(wishlistKey(book)))
      .map((book) => ({
        id: 'wishlist-' + wishlistKey(book),
        book: toWishlistItem(book),
        time: Date.parse(book.added_at ?? '') || 0,
      })),
    ...Object.entries(edits).flatMap(([id, edit]) =>
      edit.addition
        ? [
            {
              id,
              book: edit.addition.book,
              time: Date.parse(edit.addition.at) || 0,
            },
          ]
        : []
    ),
  ].sort((left, right) => left.time - right.time);

  let nextRank = recommendedBooks.length + 1;
  for (const { id, book } of newBooks) {
    if (
      edits[id]?.hidden ||
      recommendationKeys(book).some((key) => seen.has(key))
    )
      continue;
    add(book, id, nextRank);
    nextRank += 1;
  }
  return [...displayed.values()];
};

export const getOriginalRecommendation = (
  id: string,
  wishlist: WishlistRecommendation[],
  edits: RecommendationEdits = {}
) => {
  const addition = edits[id]?.addition;
  if (addition) return addition.book;
  if (id.startsWith('recommendation-')) {
    return recommendedBooks[Number(id.slice('recommendation-'.length)) - 1];
  }
  const book = wishlist.find((item) => 'wishlist-' + wishlistKey(item) === id);
  return book ? toWishlistItem(book) : undefined;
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
  shelf_series_thickness_mm?: number;
  shelf_spine?: Book['shelf_spine'];
  shelf_spine_color?: string;
  page_count?: number | null;
  is_public: true;
  is_life_book: false;
  rating: null;
  read_count: number;
};

export type RecommendedEntry = RecommendedVolume & {
  rank: number;
  editions: RecommendedVolume[];
};

export const buildRecommendedShelf = (
  catalog: RecommendedCatalogBook[] | null,
  wishlist: WishlistRecommendation[] = [],
  plan: RecommendationPlanItem[] = buildRecommendationPlan(wishlist)
): RecommendedEntry[] => {
  const catalogBooks = [...wishlist, ...(catalog ?? [])];
  const byId = new Map(catalogBooks.map((book) => [book.id, book]));
  const byIsbn = new Map(
    catalogBooks.flatMap((book) => (book.isbn ? [[book.isbn, book]] : []))
  );
  return plan.map(({ title, editions = [], yes24, id, rank }) => {
    const makeVolume = (
      edition?: (typeof editions)[number]
    ): RecommendedVolume => {
      const data = edition && byId.get(edition.catalogId);
      // 승인 목록 조회에 성공했는데 없는 판본은 제목만 남긴다.
      // 조회가 일시 실패했을 때는 편집 시 검증한 기존 링크·표지를 사용할 수 있다.
      const verifiedEdition = data || catalog === null ? edition : undefined;
      const size = editionDimensions(
        data?.isbn ?? (!edition ? yes24?.isbn : undefined),
        data
      );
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
        thickness_mm: size?.thickness_mm ?? null,
        shelf_series_thickness_mm: size?.seriesThickness,
        page_count: data?.page_count ?? null,
        shelf_height_mm: size ? displayHeightMm(size) : undefined,
        is_public: true,
        is_life_book: false,
        rating: null,
        read_count: 0,
      };
    };

    const volumes = editions.map(makeVolume);
    // 한 추천에 권 번호로 묶은 책도 같은 선반 높이로 세운다.
    if (
      volumes.length > 1 &&
      volumes.every((v) => /^\d+권$/.test(v.label ?? ''))
    ) {
      const height =
        mostFrequentSize(
          editions.map((e) => byId.get(e.catalogId)?.height_mm)
        ) ?? mostFrequentSize(volumes.map((v) => v.shelf_height_mm));
      if (height) for (const volume of volumes) volume.shelf_height_mm = height;
    }
    const catalogMatch = yes24 && byIsbn.get(yes24.isbn);
    const mainVolume =
      volumes[0] ??
      (catalogMatch
        ? makeVolume({ catalogId: catalogMatch.id })
        : {
            ...makeVolume(),
            ...(yes24 && {
              href: `https://www.yes24.com/product/goods/${yes24.itemId}`,
              cover_image: buildYes24CoverUrl(yes24.itemId),
              spine_image: yes24.hasSpine
                ? buildYes24SpineUrl(yes24.itemId)
                : null,
              provider_item_id: yes24.itemId,
            }),
          });
    const category =
      volumes.find((volume) => volume.category)?.category ??
      mainVolume.category;
    return {
      ...mainVolume,
      id,
      title,
      rank,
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
