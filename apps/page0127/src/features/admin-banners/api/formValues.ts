import 'server-only';

/*
 * 어드민 배너·표지 폼 값 다듬기 — 띠지(slideActions)와 표지(coverActions)가 함께 쓴다.
 * 'use server' 파일은 async 함수만 내보낼 수 있어서 보통 함수는 여기 따로 둔다.
 */

export const BANNER_ART_BUCKET = 'banner-art';
/** 브라우저가 WEBP 로 줄여 보내므로(띠지 600px·표지 1000px) 보통 수백 KB 안. 버킷 한도와 같다 */
export const MAX_BANNER_ART_BYTES = 1024 * 1024;
export const ART_EXTENSION_BY_TYPE: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
};

/** DB CHECK 과 같은 범위 — 범위 밖이면 저장 자체가 실패하므로 미리 맞춘다 */
export const clamp = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;

export const HEX_COLOR = /^#[0-9a-f]{6}$/i;
export const colorOrNull = (value: string): string | null =>
  HEX_COLOR.test(value.trim()) ? value.trim() : null;

/** 그림 주소는 우리 버킷에서 올린 것만 받는다(아무 외부 주소나 홈 표지에 뜨지 않게) */
export const artUrlOrNull = (value: string): string | null => {
  const url = value.trim();
  if (!url) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (
    !base ||
    !url.startsWith(`${base}/storage/v1/object/public/${BANNER_ART_BUCKET}/`)
  ) {
    throw new Error('그림은 이 화면에서 올린 파일만 쓸 수 있습니다.');
  }
  return url;
};

/**
 * 빈 문자열을 NULL 로 되돌린다.
 *
 * datetime-local 입력을 비우면 '' 가 오는데, 그대로 넣으면 timestamptz 캐스팅이
 * 실패한다. 빈 값의 뜻은 "제한 없음"이므로 NULL 이어야 한다 — 여기서 안 바꾸면
 * 운영자가 예약을 **취소할 방법이 없어진다**(한 번 넣으면 못 지운다).
 */
export const emptyToNull = (value: string): string | null =>
  value.trim() || null;
