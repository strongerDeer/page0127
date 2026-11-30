/**
 * 아이폰·아이패드인지 — 공유 창의 "이미지 저장"을 공유 시트로 보낼 기기(HJ 2026-11-30).
 *
 * 왜 iOS 만인가
 * - iOS 사파리는 a[download] 를 "파일 받기"로만 처리해 사진첩에 안 들어간다 → 공유 시트의 "이미지 저장"으로.
 * - 안드로이드는 다운로드가 갤러리(다운로드 폴더)에 바로 보이고, 공유 시트엔 "저장" 항목이 없는 경우가 많다
 *   → 예전처럼 다운로드가 낫다. 그래서 "터치 기기" 대신 iOS 로 고른다.
 * - 아이패드(iPadOS 13+)는 데스크톱 사이트 요청이 기본이라 UA 가 맥(Macintosh)으로 온다.
 *   맥은 터치가 없으니 터치 지점 수(maxTouchPoints > 1)로 아이패드만 가른다.
 */
export const isIosDevice = (userAgent: string, maxTouchPoints: number) =>
  /iPhone|iPad|iPod/.test(userAgent) ||
  (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
