import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** 독서 성향 그림을 OG 카드에 넣을 크기(원본 PNG 320px) */
export const TYPE_ART_SIZE = 260;

/**
 * 독서 성향 그림(public/og/taste-{slug}.png) → data URI.
 * satori 는 webp 를 못 읽어서 public/images/taste-types 의 webp 대신 256색 PNG 사본을 쓴다(장당 약 15KB).
 */
export const readTasteTypeArt = (slug: string) =>
  `data:image/png;base64,${readFileSync(
    join(process.cwd(), `public/og/taste-${slug}.png`)
  ).toString('base64')}`;
