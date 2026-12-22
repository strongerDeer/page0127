import { stripSubtitle } from '@/entities/book/model/bookMetaTitle';

import { STORY_KINDS } from './paths';
import { parseStoryPoll } from './poll';

import type {
  Story,
  StoryCharacterGroup,
  StoryImage,
  StoryKind,
  StoryLeadStat,
  StorySummary,
} from './types';

/**
 * stories 행 → 화면용 타입.
 *
 * JSONB 칸(map_image·map_cards·characters)은 DB 가 모양을 검사하지 않는다.
 * 저장하는 어드민 코드가 검사하지만, 손으로 고친 행 하나 때문에 공개 페이지가 깨지면 안 되므로
 * 읽을 때도 모양이 틀린 항목은 조용히 버린다.
 */
export type StoryRow = {
  id: string;
  slug: string;
  /** 책 없는 글(독서 이야기)은 null — 20261124000600 */
  book_id: string | null;
  book_title: string | null;
  book_author: string | null;
  title: string;
  description: string | null;
  rating: number | null;
  map_image: unknown;
  lead_stat?: unknown;
  /** 20261127004000 — 마이그레이션 전 행(테스트 픽스처 등)엔 없을 수 있다 */
  cover_image?: unknown;
  cover_position?: string | null;
  is_review?: boolean | null;
  /** 20261207050000 — 없으면 옛 칸(book_id·is_review)으로 짐작 */
  kind?: string | null;
  published_at: string | null;
  updated_at: string;
  created_at?: string;
  body?: string | null;
  first_heading?: string | null;
  poll?: unknown;
  map_cards?: unknown;
  characters?: unknown;
  global_books?: unknown;
};

export const STORY_SUMMARY_COLUMNS =
  'id, slug, book_id, book_title, book_author, title, description, rating, map_image, map_cards, lead_stat, cover_image, cover_position, kind, published_at, updated_at, characters, global_books(isbn, source, review_status)';
export const STORY_COLUMNS = `${STORY_SUMMARY_COLUMNS}, body, poll, first_heading`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const toStoryImage = (value: unknown): StoryImage | null => {
  if (!isRecord(value)) return null;
  const { src, width, height, alt } = value;
  if (typeof src !== 'string' || !src) return null;
  if (typeof width !== 'number' || typeof height !== 'number') return null;
  if (width <= 0 || height <= 0) return null;
  return { src, width, height, alt: typeof alt === 'string' ? alt : '' };
};

/** "가로% 세로%"(0~100 정수)만 받는다 — DB CHECK 와 같은 규칙. 틀리면 가운데 */
const POSITION = /^(100|[1-9]?[0-9])% (100|[1-9]?[0-9])%$/;
export const DEFAULT_COVER_POSITION = '50% 50%';
export const toCoverPosition = (value: unknown): string =>
  typeof value === 'string' && POSITION.test(value)
    ? value
    : DEFAULT_COVER_POSITION;

export const toLeadStat = (value: unknown): StoryLeadStat | null => {
  if (!isRecord(value)) return null;
  const { value: number, unit, label, people } = value;
  if (typeof number !== 'number' || !Number.isFinite(number)) return null;
  return {
    value: number,
    unit: typeof unit === 'string' ? unit : '',
    label: typeof label === 'string' ? label : '',
    people:
      typeof people === 'number' && people >= 0 && people <= 10 ? people : null,
  };
};

const toStoryImages = (value: unknown): StoryImage[] =>
  Array.isArray(value)
    ? value.map(toStoryImage).filter((image) => image !== null)
    : [];

export const toCharacterGroups = (value: unknown): StoryCharacterGroup[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((group) => {
    if (!isRecord(group) || typeof group.name !== 'string') return [];
    const people = Array.isArray(group.people)
      ? group.people.flatMap((person) =>
          isRecord(person) && typeof person.name === 'string' && person.name
            ? [
                {
                  name: person.name,
                  role: typeof person.role === 'string' ? person.role : '',
                },
              ]
            : []
        )
      : [];
    return people.length > 0 ? [{ name: group.name, people }] : [];
  });
};

/**
 * 글 종류 — kind 칸을 믿되, 모르는 값·칸 없는 행은 옛 규칙(책 + 독후감 = 책 후기)으로 짐작한다.
 * 책 후기인데 책이 없는 행(손으로 고친 경우)은 독서 정보로 — 책 카드·"독후감" 제목이 책을 전제로 한다
 */
export const toStoryKind = (
  row: Pick<StoryRow, 'kind' | 'book_id' | 'is_review'>
): StoryKind => {
  const kind = STORY_KINDS.find((k) => k === row.kind);
  const guessed = kind ?? (row.is_review === false ? 'info' : 'review');
  return guessed === 'review' && !row.book_id ? 'info' : guessed;
};

export const toStorySummary = (row: StoryRow): StorySummary => ({
  id: row.id,
  slug: row.slug,
  bookId: row.book_id ?? null,
  bookIsbn:
    isRecord(row.global_books) &&
    typeof row.global_books.isbn === 'string' &&
    row.global_books.review_status === 'approved' &&
    row.global_books.source !== 'manual'
      ? row.global_books.isbn
      : null,
  characterNames: [
    ...new Set(
      toCharacterGroups(row.characters).flatMap((group) =>
        group.people.map(({ name }) => name.trim()).filter(Boolean)
      )
    ),
  ],
  // 서점 제목의 '- 개정판'·부제는 보여 줄 때만 뗀다(DB 원본은 그대로)
  bookTitle: row.book_id ? stripSubtitle(row.book_title ?? '') : '',
  author: row.book_author ?? '',
  title: row.title,
  description: row.description ?? '',
  rating: row.rating ?? 0,
  mapImage: toStoryImage(row.map_image),
  mapCards: toStoryImages(row.map_cards),
  coverImage: toStoryImage(row.cover_image),
  // 대표 이미지가 있을 때만 공유 그림도 읽는다(cover_image.share)
  shareImage: isRecord(row.cover_image)
    ? toStoryImage(row.cover_image.share)
    : null,
  coverPosition: toCoverPosition(row.cover_position),
  kind: toStoryKind(row),
  leadStat: toLeadStat(row.lead_stat),
  publishedAt: row.published_at ?? row.created_at ?? row.updated_at,
  updatedAt: row.updated_at,
});

export const toStory = (row: StoryRow): Story => ({
  ...toStorySummary(row),
  body: row.body ?? '',
  firstHeading: row.first_heading ?? null,
  poll: parseStoryPoll(row.poll),
  characters: toCharacterGroups(row.characters),
});
