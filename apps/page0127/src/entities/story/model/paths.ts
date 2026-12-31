import type { StoryKind } from './types';

export const LITTLE_PRINCE_TYPING_STORY_SLUG = 'little-prince-online-typing';

export const storyPath = (slug: string) => `/blog/${slug}`;

export const storyMapPath = (slug: string) =>
  `${storyPath(slug)}#character-map`;

/**
 * 글 공유 이미지(og:image) 주소 — 뒤에 수정 시각을 붙여 저장할 때마다 주소가 바뀌게 한다.
 * 주소가 같으면 CDN·카카오톡이 옛 그림을 계속 보여 준다(2026-11-24).
 */
export const storyShareImagePath = (slug: string, updatedAt: string) => {
  const version = new Date(updatedAt).getTime();
  const base = `${storyPath(slug)}/share-image`;
  const query = new URLSearchParams();
  if (!Number.isNaN(version)) query.set('v', String(version));
  if (slug === LITTLE_PRINCE_TYPING_STORY_SLUG) query.set('layout', '6');
  return query.size ? `${base}?${query}` : base;
};

/** 상대 경로(/images/...)는 사이트 주소를 붙여 절대 주소로 — JSON-LD·사이트맵·OG 는 절대 주소가 필요하다 */
export const absoluteImageUrl = (src: string, siteUrl: string) =>
  /^https?:\/\//.test(src) ? src : `${siteUrl}${src}`;

/**
 * ISO 시각 → "2026년 11월 23일" (한국 날짜).
 * 서버(UTC)에서 그려도 한국 날짜가 나오게 시간대를 고정한다.
 */
export const formatStoryDate = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
};

/** ISO 시각 → 2026.11.23 (한국 날짜) */
export const formatStoryShortDate = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return parts.replaceAll('-', '.');
};

/**
 * 책 후기인가 — 글 안에 "독후감" 제목을 다는 글(HJ 2026-11-27 → 12/7 kind 로).
 * 책을 연결해도 대온실(책 속 장소)·필사 제작기처럼 후기가 아닌 글은 제목 없이 본문만.
 */
export const isBookReview = (story: {
  bookId: string | null;
  kind: StoryKind;
}) => Boolean(story.bookId) && story.kind === 'review';

/** 목록 꼬리표·어드민 라디오의 글 종류 이름(HJ 2026-12-07 B안) */
export const STORY_KIND_LABEL: Record<StoryKind, string> = {
  review: '책 후기',
  info: '독서 정보',
  making: '만든 이야기',
  exhibition: '전시·공간',
};

export const STORY_KINDS = Object.keys(STORY_KIND_LABEL) as StoryKind[];

export const storyKindLabel = (story: { kind: StoryKind }) =>
  STORY_KIND_LABEL[story.kind];
