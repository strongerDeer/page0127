/**
 * 히어로 배너 슬라이드 타입 (FSD entity)
 *
 * HeroSlide는 화면 표시용, HeroSlideRow는 DB 행.
 * widget(landing)·feature(admin-banners) 양쪽이 이 entity에서 import한다.
 */
export type HeroSlide = {
  id: string;
  /** 코드에서 추가한 띠지는 어드민 배너 행이 없다. */
  countInAdmin?: false;
  eyebrow: string;
  /** 2줄 메인 카피 */
  lines: [string, string];
  sub: string;
  href: string;
  cta: string;
  /** 배경색 hex (단색) */
  bg: string;
  /** 글자색 hex */
  fg: string;
  /** default=기본 띠지 문구, custom=이 슬라이드의 문구·색 */
  beltStyle: BeltStyle;
  /** 띠지 배경 그림(높이 꽉 차게·오른쪽 붙임). custom 띠지에서만 쓴다 */
  beltArt: string | null;
};

export type BeltStyle = 'default' | 'custom';

/** 표지 위 그림. 위치는 표지 기준 %(그림 가운데), 크기는 표지 너비 대비 %(최대 100) */
export type HeroCoverArt = {
  url: string;
  x: number;
  y: number;
  w: number;
};

/**
 * 홈 앞표지 — 기본 파란 표지이거나 기념일용으로 갈아입힌 표지(cover_themes 한 줄).
 * 판별 유니온: style 이 'custom' 일 때만 색·제목·그림이 있다.
 * 2026-12-01 HJ: 띠지 배너(hero_slides)와 따로 고른다 — 띠지가 돌아가도 표지는 그대로.
 */
export type HeroCover =
  | { style: 'default' }
  | {
      style: 'custom';
      bg: string;
      fg: string;
      /** 비우면 기본 제목(굴러가는 단어)을 그대로 쓴다 */
      title: string | null;
      /** 큰 숫자 "0127." 을 보일지 */
      showNumber: boolean;
      /** 큰 숫자 글자(예: 1225). null 이면 0127. 마침표는 화면이 붙인다 */
      number: string | null;
      art: HeroCoverArt | null;
    };

/**
 * 슬라이드 행이 가진 모든 컬럼.
 *
 * 랜딩 조회와 어드민 조회가 각각 select 문자열을 들고 있었다. 그래서 컬럼을 넷
 * 늘렸을 때 한쪽만 고치고 다른 쪽은 그대로였고, 어드민이 click_count 를
 * undefined 로 읽어 500 이 났다(실제로 발생). 목록을 한 곳에 두어 그 어긋남이
 * 생길 자리를 없앤다.
 */
export const HERO_SLIDE_COLUMNS =
  'id, eyebrow, line1, line2, sub, href, cta, bg, fg, sort_order, is_active, audience, starts_at, ends_at, click_count, belt_style, belt_art_url';

export type HeroSlideRow = {
  id: string;
  eyebrow: string;
  line1: string;
  line2: string;
  sub: string;
  href: string;
  cta: string;
  bg: string;
  fg: string;
  sort_order: number;
  is_active: boolean;
  /** 노출 대상 — all/guest/member. DB CHECK 과 같은 값이다 */
  audience: 'all' | 'guest' | 'member';
  /** 예약 게시 구간. null 이면 제한 없음 */
  starts_at: string | null;
  ends_at: string | null;
  /** 누적 클릭 수 — 어드민 목록에서 눈으로 비교하는 값 */
  click_count: number;
  belt_style: BeltStyle;
  /** 띠지 배경 그림 — banner-art 버킷 공개 주소. null 이면 그림 없음 */
  belt_art_url: string | null;
};

/**
 * 표지 테마 행(cover_themes) — 2026-12-01 띠지 배너에서 떼어 낸 표지.
 * hero_slides 의 옛 표지 열(cover_style·cover_bg…)은 20261201004000 마이그레이션에서 지웠다.
 */
export const COVER_THEME_COLUMNS =
  'id, name, bg, fg, title, big_number, show_number, art_url, art_x, art_y, art_w, is_active, starts_at, ends_at, created_at, updated_at';

export type CoverThemeRow = {
  id: string;
  /** 어드민에서 부르는 이름 — 화면엔 안 나온다 */
  name: string;
  bg: string;
  fg: string;
  /** null 이면 기본 제목 */
  title: string | null;
  /** 큰 숫자. null 이면 0127 */
  big_number: string | null;
  show_number: boolean;
  art_url: string | null;
  art_x: number;
  art_y: number;
  /** 표지 너비 대비 % (10~100) */
  art_w: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
};
