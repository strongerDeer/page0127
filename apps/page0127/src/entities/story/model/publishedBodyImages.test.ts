import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { replacePublishedBodyImageSources } from './publishedBodyImages';
import waysOfReadingImages from './waysOfReadingImages.json';

const origin =
  'https://sjngwxtykqhlsvxcyqah.supabase.co/storage/v1/object/public/story-images/';
const assetPath = '/images/stories/ways-of-reading/optimized/';
const [source, file] = Object.entries(waysOfReadingImages)[0];

it('공개 전시 글의 그림 주소만 바꾸고 링크와 그림 크기·캡션을 보존한다', () => {
  const url = origin + source;
  const original = [
    `[![그림](<${url}#680x449> "캡션")](/book-calendar?k=exhibition)`,
    `[출처](${url})`,
    `![새 이미지](${origin}new.webp#680x449)`,
  ].join('\n');
  const result = replacePublishedBodyImageSources('ways-of-reading', original);
  expect(result).toBe(original.replace(`<${url}#`, `<${assetPath}${file}#`));
  expect(replacePublishedBodyImageSources('another-story', original)).toBe(
    original
  );
  expect(
    replacePublishedBodyImageSources(
      'ways-of-reading',
      original.replaceAll('sjngwxtykqhlsvxcyqah', 'another-project')
    )
  ).not.toContain(assetPath);
});

it('경량 이미지 주소는 배포에 포함된 파일과 내용 해시가 일치한다', () => {
  for (const name of Object.values(waysOfReadingImages)) {
    const data = readFileSync(
      new URL(`../../../../public${assetPath}${name}`, import.meta.url)
    );
    expect(createHash('sha256').update(data).digest('hex').slice(0, 16)).toBe(
      name.split('.')[0]
    );
  }
});
