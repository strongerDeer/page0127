import { readImageSize } from './imageSize';

export type LoadedImage = {
  /** data URI — satori 가 같은 이미지를 다시 받지 않게 받은 바이트를 그대로 넘긴다 */
  src: string;
  width: number;
  height: number;
};

/** 한 장에 이보다 오래 걸리면 포기한다 — 스토리 이미지 전체가 한 장 때문에 늦어지지 않게 */
const LOAD_TIMEOUT_MS = 4000;

/** RIFF....WEBP — 주소·content-type 이 틀려도 바이트로 알아본다 */
const isWebp = (buffer: ArrayBuffer): boolean => {
  const b = new Uint8Array(buffer, 0, Math.min(12, buffer.byteLength));
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...b.slice(from, to));
  return b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
};

/**
 * 공유 이미지에 넣을 이미지를 받아 크기를 읽는다. 못 받거나 이미지가 아니면 null.
 * 실패를 던지지 않는다 — 부르는 쪽이 대신할 모양(글자 책등 등)을 정한다.
 *
 * WebP 도 null 이다. satori(next/og)는 PNG·JPEG·GIF 만 그리고 WebP 는 에러 없이 빈칸으로 둔다.
 * 2026-11-30 운영: 대표 이미지가 WebP 로 저장돼 책 이야기 OG 가 통째로 하얗게 나갔다.
 * null 을 주면 부르는 쪽이 자동 그림·글자 책등으로 대신한다 — 빈 그림보다 낫다.
 */
export const loadImage = async (url: string): Promise<LoadedImage | null> => {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
    });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.startsWith('image/')) return null;

    const buffer = await res.arrayBuffer();
    if (type.startsWith('image/webp') || isWebp(buffer)) return null;
    const size = readImageSize(buffer);
    if (!size) return null;

    return {
      ...size,
      src: `data:${type};base64,${Buffer.from(buffer).toString('base64')}`,
    };
  } catch {
    return null;
  }
};

/**
 * 공유 이미지의 프로필 사진 — 미리 받아 data URI 로 준다. 못 그리면 null.
 *
 * 왜 주소를 <img src> 에 그대로 넘기지 않는가:
 * satori 가 직접 받으면 WebP·죽은 주소도 에러 없이 **빈 동그라미**로 그린다.
 * 2026-12-07 운영: 프로필 사진이 WebP 로 저장돼 서재 공유 이미지 사진 칸이 비었다
 * (업로드는 #763 부터 JPEG 지만, 그 전에 저장된 WebP 사진이 남아 있다).
 * null 을 주면 카드가 이름 첫 글자 동그라미로 대신한다.
 */
export const loadAvatarSrc = async (
  url: string | null | undefined
): Promise<string | null> => {
  if (!url) return null;
  return (await loadImage(url))?.src ?? null;
};
