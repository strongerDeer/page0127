/**
 * 공식 서재(/page0127) 아이디.
 *
 * 이 아이디는 사용자가 못 쓰고 운영자만 붙일 수 있다(DB 트리거
 * 20261205040000_official_username_page0127.sql). 그래서 "이 아이디면 운영자 계정"이라고
 * 믿고 예외를 걸 수 있다 — 예: 취향 분석 전문을 방문자에게도 공개(2026-12-05 HJ A안).
 */
export const OFFICIAL_USERNAME = 'page0127';

export const isOfficialUsername = (username: string | null | undefined) =>
  username === OFFICIAL_USERNAME;

export const PUBLIC_SHELF_LABEL = '공개 서재';
