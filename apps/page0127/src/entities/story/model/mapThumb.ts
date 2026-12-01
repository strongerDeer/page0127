import type { StoryImage } from './types';

/**
 * 관계도를 대표하는 그림 한 장 — 전체 그림이 있으면 그것, 없으면 첫 카드.
 *
 * 혼모노처럼 카드만 올린 글(2026-12-01)도 목차·목록 썸네일·OG 대체 그림이
 * "관계도가 있는 글"로 다뤄지도록, mapImage 를 직접 보던 곳은 이 함수를 거친다.
 */
export const mapThumb = (story: {
  mapImage: StoryImage | null;
  mapCards: StoryImage[];
}): StoryImage | null => story.mapImage ?? story.mapCards[0] ?? null;
