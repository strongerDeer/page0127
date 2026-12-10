/**
 * 공식 SNS 계정 주소 — 한곳에 모아 둔다.
 *
 * 푸터(사람이 누르는 링크)와 JSON-LD sameAs(검색엔진용 연결)가 같은 주소를
 * 써야 한다. 계정 이름이 바뀌면 이 파일만 고치면 된다.
 */
export const INSTAGRAM_URL = 'https://www.instagram.com/page0127._/';
export const YOUTUBE_URL = 'https://www.youtube.com/@page.0127';

/** 스레드 공식 계정(2026-11-26 개설). JSON-LD sameAs 에서 사용한다. */
export const THREADS_URL = 'https://www.threads.com/@page0127._';

export const OFFICIAL_SOCIAL_URLS = [
  INSTAGRAM_URL,
  YOUTUBE_URL,
  THREADS_URL,
] as const;
