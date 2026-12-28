import type { Book } from '@/entities/book';

type ImageReference = string | [directory: number, path: string] | null;

/** 방문자 서재의 책장·검색·달력·배지가 실제로 읽는 칸. */
type VisitorBookRow = [
  id: Book['id'],
  isbn: Book['isbn'],
  title: Book['title'],
  author: Book['author'],
  category: Book['category'],
  status: Book['status'],
  createdAt: Book['created_at'],
  completedDate: Book['completed_date'],
  completedYear: Book['completed_year'],
  startDate: Book['start_date'],
  rating: Book['rating'],
  lifeBook: Book['is_life_book'],
  readCount: Book['read_count'],
  pageCount: Book['page_count'],
  thickness: Book['thickness_mm'],
  publicationDate: Book['pub_date'],
  review: Book['one_line_review'],
  providerItemId: Book['provider_item_id'],
  cover: ImageReference,
  spine: ImageReference,
  isPublic: Book['is_public'],
  isMasked?: Book['is_masked'],
  source?: Book['source'],
  reviewStatus?: Book['catalog_review_status'],
  shelfHeight?: number,
  shelfCoverAspect?: number,
  seriesThickness?: number,
  spineProfile?: Book['shelf_spine'],
  spineColor?: string,
  publisher?: Book['publisher'],
  catalogSeries?: Book['catalog_series'],
];

export type VisitorLibraryBooks = {
  imageDirectories: string[];
  rows: VisitorBookRow[];
};

// 같은 저장소 또는 YES24 주소의 공통 앞부분은 한 번만 보낸다.
// 오래된 공급자 주소나 직접 업로드한 주소는 원문으로 보존한다.
const MEDIA_DIRECTORY =
  /^https?:\/\/[^/]+\/(?:storage\/v1\/object\/public\/book-covers\/|goods\/)/;

/** Exclude only the masked duplicates for the selected shelf scope. */
export const excludeMaskedShelfDuplicates = (
  books: Book[],
  maskedIds?: string[]
): Book[] => {
  if (!maskedIds?.length) return books;
  const excluded = new Set(maskedIds);
  return books.filter((book) => !book.is_masked || !excluded.has(book.id));
};

export const packVisitorLibraryBooks = (books: Book[]): VisitorLibraryBooks => {
  const directories = new Map<string, number>();
  const imageReference = (url: string | null): ImageReference => {
    const directory = url?.match(MEDIA_DIRECTORY)?.[0];
    if (!url || !directory) return url;

    let index = directories.get(directory);
    if (index === undefined) {
      index = directories.size;
      directories.set(directory, index);
    }
    return [index, url.slice(directory.length)];
  };

  const rows = books.map((book): VisitorBookRow => [
    book.id,
    book.isbn,
    book.title,
    book.author,
    book.category,
    book.status,
    book.created_at,
    book.completed_date,
    book.completed_year,
    book.start_date,
    book.rating,
    book.is_life_book,
    book.read_count,
    book.page_count,
    book.thickness_mm,
    book.pub_date,
    book.one_line_review,
    book.provider_item_id,
    imageReference(book.cover_image),
    imageReference(book.spine_image),
    book.is_public,
    book.is_masked,
    book.source ?? null,
    book.catalog_review_status,
    book.is_public ? book.shelf_height_mm : undefined,
    book.is_public && !book.is_masked ? book.shelf_cover_aspect : undefined,
    book.is_public && !book.is_masked
      ? book.shelf_series_thickness_mm
      : undefined,
    book.is_public && !book.is_masked ? book.shelf_spine : undefined,
    book.is_public && !book.is_masked ? book.shelf_spine_color : undefined,
    book.is_public && !book.is_masked ? book.publisher : null,
    book.is_public && !book.is_masked
      ? (book.catalog_series ?? undefined)
      : undefined,
  ]);

  return { imageDirectories: [...directories.keys()], rows };
};

export const unpackVisitorLibraryBooks = (
  { imageDirectories, rows }: VisitorLibraryBooks,
  userId: string
): Book[] => {
  const imageUrl = (reference: ImageReference) =>
    Array.isArray(reference)
      ? imageDirectories[reference[0]] + reference[1]
      : reference;

  return rows.map(
    ([
      id,
      isbn,
      title,
      author,
      category,
      status,
      createdAt,
      completedDate,
      completedYear,
      startDate,
      rating,
      lifeBook,
      readCount,
      pageCount,
      thickness,
      publicationDate,
      review,
      providerItemId,
      cover,
      spine,
      isPublic,
      isMasked,
      source,
      reviewStatus,
      shelfHeight,
      shelfCoverAspect,
      seriesThickness,
      spineProfile,
      spineColor,
      publisher,
      catalogSeries,
    ]) => ({
      id,
      user_id: userId,
      isbn,
      title,
      author,
      category,
      status,
      created_at: createdAt,
      completed_date: completedDate,
      completed_year: completedYear,
      start_date: startDate,
      rating,
      is_life_book: lifeBook,
      read_count: readCount,
      page_count: pageCount,
      thickness_mm: thickness,
      shelf_height_mm: shelfHeight ?? undefined,
      shelf_cover_aspect: shelfCoverAspect ?? undefined,
      shelf_series_thickness_mm: seriesThickness ?? undefined,
      shelf_spine: spineProfile ?? undefined,
      shelf_spine_color: spineColor ?? undefined,
      pub_date: publicationDate,
      one_line_review: review,
      provider_item_id: providerItemId,
      cover_image: imageUrl(cover),
      spine_image: imageUrl(spine),
      is_public: isPublic,
      is_masked: isMasked,
      source: source ?? null,
      catalog_review_status: reviewStatus ?? undefined,
      sub_title: null,
      publisher: isPublic && !isMasked ? (publisher ?? null) : null,
      catalog_series:
        isPublic && !isMasked ? (catalogSeries ?? undefined) : undefined,
      description: null,
      toc: null,
      personal_memo: null,
      tags: null,
      updated_at: createdAt,
    })
  );
};
