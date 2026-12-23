import { isAllowedImageSrc, readImageSize } from './bodyImage';

import type { ExtraProps } from 'react-markdown';

/**
 * 본문 속 링크 카드 자리 표시 (HJ 2026-12-13 B안).
 *
 * 왜 필요한가: "이전 책 글", "필사하러 가기" 같은 우리 사이트 안 링크를 노션 북마크처럼
 * 가로형 카드(썸네일·제목·설명)로 보여 주고 싶다. 본문에 아래 한 줄만 적는다.
 *
 *   [[링크카드 /blog/small-things]]
 *
 * 왜 자동 변환(단독 줄 링크 → 카드)이 아닌가: 출처 링크 같은 일반 링크까지 카드로 바뀐다.
 * 쓴 곳만 카드가 되도록 [[인물관계도]] 처럼 명시 표시로 한다(HJ "출처 때문에 B").
 *
 * 규칙 — mapMarker·spoilerBlock 과 같다
 * - 한 줄에 혼자 있을 때만 표시다(앞뒤 공백 무시). 문장 안에 섞이면 그냥 글자다.
 * - 코드 블록(``` · ~~~) 안은 건너뛴다.
 * - 우리 사이트 안 경로만(/로 시작, 영문 소문자·숫자·하이픈·슬래시). 외부 주소·쿼리·`..` 는 표시가 아니다.
 *   (외부 링크는 제목·썸네일을 가져오려면 외부 요청이 필요해 이번엔 뺐다)
 */
/** 카드 한 장에 그릴 정보 — 서버가 경로로 찾아 StoryMarkdown 에 넘긴다 */
export type LinkCardData = {
  href: string;
  title: string;
  description: string;
  /** 없으면 글자만 있는 카드 */
  image: { src: string; width: number; height: number } | null;
  /** 이미지 CSS object-position — 기본 가운데 */
  imagePosition?: string;
  /** 카드 위 작은 글자 — "책 이야기" / "필사" (앞에 page0127. 가 붙는다) */
  label: string;
  /** 카드 아래 줄 — "책 이야기 읽기" / "필사하러 가기" */
  cta: string;
};

const BOOK_EXHIBITIONS_HREF = '/book-calendar?k=exhibition';

/** 기존 본문에 저장된 책 달력 이미지 링크를 공통 가로형 카드로 표시한다. */
export const readBookCalendarImageCard = (
  node: ExtraProps['node'],
  supabaseUrl: string | undefined
): LinkCardData | null => {
  const link = node?.children[0];
  if (
    node?.children.length !== 1 ||
    link?.type !== 'element' ||
    link.tagName !== 'a' ||
    link.properties.href !== BOOK_EXHIBITIONS_HREF ||
    link.children.length !== 1
  ) {
    return null;
  }

  const image = link.children[0];
  if (image.type !== 'element' || image.tagName !== 'img') return null;
  const src = image.properties.src;
  if (typeof src !== 'string' || !isAllowedImageSrc(src, supabaseUrl))
    return null;
  const size = readImageSize(src);
  if (!size) return null;

  return {
    href: BOOK_EXHIBITIONS_HREF,
    label: '책 달력',
    title: '책 달력에서 전시 보기',
    description: '지금 열리는 책 전시와 다가오는 도서전 일정을 모아봤어요.',
    cta: '전시 목록 보기',
    image: { src: src.split('#')[0], ...size },
  };
};

const MARKER = /^\[\[링크카드\s+(\/[a-z0-9][a-z0-9/-]*)\]\]$/;

/** ``` 또는 ~~~ 로 여닫는 코드 블록 줄 */
const FENCE = /^\s{0,3}(```|~~~)/;

/** 문단 글자가 표시 한 줄이면 그 경로, 아니면 null */
export const parseLinkCardMarker = (text: string): string | null => {
  const path = MARKER.exec(text.trim())?.[1];
  if (!path || path.includes('//')) return null;
  return path;
};

/** 본문 속 표시 경로를 나온 순서대로, 중복 없이 — 페이지가 카드에 쓸 정보를 미리 찾는 데 쓴다 */
export const collectLinkCardPaths = (body: string): string[] => {
  const paths = new Set<string>();
  let fence: string | null = null;
  for (const line of body.split(/\r?\n/)) {
    const open = FENCE.exec(line);
    if (open) {
      if (fence === null) fence = open[1];
      else if (open[1] === fence) fence = null;
      continue;
    }
    if (fence !== null) continue;
    const path = parseLinkCardMarker(line);
    if (path) paths.add(path);
  }
  return [...paths];
};
