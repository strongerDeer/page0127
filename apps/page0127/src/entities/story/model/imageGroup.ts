import { isAllowedImageSrc, readImageSize } from './bodyImage';

import type { StoryImage } from './types';

/**
 * 본문 그림 묶음 → 카드 슬라이드 (HJ 2026-12-07 A안).
 *
 * 왜: 카드 슬라이드는 인물관계도 전용(map_cards + [[인물관계도]])이라, 정보 카드처럼 다른 카드를
 * 넣으면 제목·목차가 "인물관계도"로 고정됐다. 본문에서 그림을 빈 줄 없이 연달아 적으면
 * 그 자리에 슬라이드를 그리고, 제목은 그 위에 쓴 본문 소제목이 맡는다.
 *
 *   ## 읽기 노트
 *   ![카드 1](주소1#1080x1350)
 *   ![카드 2](주소2#1080x1350)
 *
 * 마크다운은 줄바꿈만 한 줄들을 한 문단으로 묶으므로, 위 두 그림은 <p> 하나 안에 <img> 둘로 들어온다.
 * 빈 줄로 띄운 그림은 문단이 따로라 예전처럼 한 장씩 그린다(이미 올린 글은 그대로).
 */

/** react-markdown 이 넘겨 주는 hast 노드 중 여기서 보는 모양만 */
type HastChild =
  | { type: 'text'; value: string }
  | {
      type: 'element';
      tagName: string;
      properties: Record<string, unknown>;
    }
  | { type: string };

type HastParagraph = { children: HastChild[] } | undefined;

const isElement = (
  child: HastChild
): child is Extract<HastChild, { type: 'element' }> => child.type === 'element';

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

/**
 * 문단이 "그림 2장 이상 + 줄바꿈뿐"이면 슬라이드 카드 목록, 아니면 null.
 *
 * - 허용 주소("그림 넣기"로 올린 것)이고 #가로x세로 가 있는 그림만 카드가 된다.
 *   하나라도 아니면 null — 예전처럼 한 장씩 그리고, 허용 안 된 그림의 안내(미리보기)도 그대로 나온다.
 * - 카드 설명(alt)이 비었으면 캡션("...")을 쓴다. 둘 다 없으면 슬라이드가 "제목 (2/3)"으로 채운다.
 */
export const readImageGroup = (
  node: HastParagraph,
  supabaseUrl: string | undefined
): StoryImage[] | null => {
  if (!node) return null;
  const images: StoryImage[] = [];
  for (const child of node.children) {
    if (child.type === 'text') {
      // 그림 사이 줄바꿈·공백만 허용 — 글자가 섞이면 보통 문단이다
      if ('value' in child && child.value.trim() !== '') return null;
      continue;
    }
    if (!isElement(child)) return null;
    // 줄 끝 공백 두 칸이 만드는 <br> 도 그림 사이 줄바꿈으로 본다
    if (child.tagName === 'br') continue;
    if (child.tagName !== 'img') return null;

    const src = text(child.properties.src);
    if (!isAllowedImageSrc(src, supabaseUrl)) return null;
    const size = readImageSize(src);
    if (!size) return null;
    images.push({
      // #가로x세로 는 크기 표시일 뿐이라 떼고 넘긴다
      src: src.replace(/#.*$/, ''),
      ...size,
      alt: text(child.properties.alt) || text(child.properties.title),
    });
  }
  return images.length >= 2 ? images : null;
};
