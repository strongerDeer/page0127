import waysOfReadingImages from './waysOfReadingImages.json';

// 공개 전시 후기 본문에서 확인한 편집 이미지의 경량 사본. 원본·초안 저장은 건드리지 않는다.
const ORIGINAL_IMAGE_BASE =
  'https://sjngwxtykqhlsvxcyqah.supabase.co/storage/v1/object/public/story-images/';
const STATIC_IMAGE_BASE = '/images/stories/ways-of-reading/optimized/';
const files: Readonly<Record<string, string>> = waysOfReadingImages;

export const replacePublishedBodyImageSources = (slug: string, body: string) => {
  if (slug !== 'ways-of-reading') return body;

  return body.replace(
    /(!\[[^\]\r\n]*\]\(\s*<?)([^#\s)>]+)(?=[#\s)>])/g,
    (image, markup: string, source: string) => {
      if (!source.startsWith(ORIGINAL_IMAGE_BASE)) return image;
      const filename = source.slice(ORIGINAL_IMAGE_BASE.length);
      const cachedFile = Object.hasOwn(files, filename)
        ? files[filename]
        : null;
      return cachedFile ? markup + STATIC_IMAGE_BASE + cachedFile : image;
    }
  );
};
