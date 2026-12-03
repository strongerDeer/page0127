import {
  PERSONALITY_FAMILIES,
  READING_PERSONALITY_TYPES,
} from './personalityTypes';

/**
 * 독서 성향 그림 — 세부 타입 16개마다 한 장(2026-12-03 HJ 가 직접 만든 3D 일러스트).
 *
 * 원본(1254px 투명 PNG)은 320px webp 로 줄여 public 에 둔다(장당 약 16KB).
 * 이미 줄인 파일이라 next/image 최적화(Vercel 변환 비용)는 쓰지 않는다.
 */
export const PERSONALITY_SLUGS = {
  '인물 곁에 오래 머무는 사람': 'character',
  '다음 장이 궁금한 사람': 'next-page',
  '마음의 지도를 그리는 사람': 'mind-map',
  '남의 하루에 귀 기울이는 사람': 'others-day',
  '세상의 작동 원리를 묻는 사람': 'how-world',
  '지나간 시간에서 답을 찾는 사람': 'history',
  '한 분야를 끝까지 파는 사람': 'one-field',
  '한 작가를 따라 읽는 사람': 'one-author',
  '장르를 가리지 않는 사람': 'all-genres',
  '읽기가 습관이 된 사람': 'habit',
  '밑줄을 모으는 사람': 'underline',
  '문체를 음미하는 사람': 'style',
  '일의 기술을 모으는 사람': 'work-skills',
  '생각의 틀을 다시 짜는 사람': 'new-frame',
  '쉼표를 찾는 사람': 'pause',
  '다정함을 모으는 사람': 'kindness',
} as const satisfies Record<string, string>;

/** 세부 타입의 영문 주소 이름 — 그림 파일·취향 테스트 결과 주소(/taste-test/{slug})가 같이 쓴다 */
export type PersonalitySlug =
  (typeof PERSONALITY_SLUGS)[keyof typeof PERSONALITY_SLUGS];

const TYPE_IMAGE: Record<string, string> = PERSONALITY_SLUGS;

/**
 * 계열 대표 그림 — 책 3권 첫인상은 세부 타입이 아니라 계열(8개 중 하나) 이름을 준다.
 * 계열의 첫 번째 세부 타입(목록 순서)을 대표로 쓴다.
 */
const familyImageType = (family: string): string | undefined =>
  READING_PERSONALITY_TYPES.find((t) => t.family === family)?.name;

export const toPersonalityImageSrc = (slug: string) =>
  `/images/taste-types/type-${slug}.webp`;

/** 성향 이름(세부 타입 또는 계열) → 그림 주소. 모르는 이름이면 null */
export const getPersonalityImage = (name: string): string | null => {
  const slug =
    TYPE_IMAGE[name] ??
    (PERSONALITY_FAMILIES.some((f) => f.name === name)
      ? TYPE_IMAGE[familyImageType(name) ?? '']
      : undefined);
  return slug ? toPersonalityImageSrc(slug) : null;
};

/**
 * 아직 성향이 없는 손님에게 보여 줄 한 장 — 물음표가 있는 '세상의 작동 원리를 묻는 사람' 그림이
 * "나는 어떤 사람일까?" 질문과 맞는다. 여러 장 겹치면 어수선했다(2026-12-03 HJ: 한 장씩만).
 */
export const PERSONALITY_TEASER_IMAGE = toPersonalityImageSrc('how-world');
