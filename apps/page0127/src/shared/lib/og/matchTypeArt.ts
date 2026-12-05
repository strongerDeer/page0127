import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

/**
 * 케미 16타입 그림(public/og/chemistry-match-*.png) → data URI. ⚠️ 서버 전용
 * satori 는 webp 를 못 읽어서 public/images/chemistry 의 webp 대신 256색 PNG 사본(장당 약 25KB)을 쓴다.
 * imageSrc 는 getCompatibilityMatchType 이 주는 '/images/chemistry/match-…webp' 경로.
 * 못 읽으면 null — 그림 없이 카드를 그린다(공유가 그림 한 장 때문에 실패하지 않게).
 */
export const readMatchTypeArt = (imageSrc: string): string | null => {
  try {
    const name = basename(imageSrc, '.webp');
    return `data:image/png;base64,${readFileSync(
      join(process.cwd(), `public/og/chemistry-${name}.png`)
    ).toString('base64')}`;
  } catch {
    return null;
  }
};
