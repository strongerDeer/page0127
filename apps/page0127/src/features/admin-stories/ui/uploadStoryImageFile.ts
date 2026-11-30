import { resizeAvatarFile } from '@/shared/lib/resizeAvatar';

import { uploadStoryImage } from '../api/storyActions';

import type { StoryImage } from '@/entities/story';

/**
 * 관계도는 글자가 작아 크게 둔다 — 긴 변 2400px. 확대 창이 원본 크기까지 키워 보여 준다.
 * (프로필·표지와 같은 줄이기 함수를 긴 변만 바꿔 쓴다)
 */
const STORY_IMAGE_MAX_EDGE = 2400;

const measure = async (file: File) => {
  const bitmap = await createImageBitmap(file);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
};

/** satori(next/og)가 그릴 수 있는 형식 — WebP 는 빈칸이 된다 */
const OG_DRAWABLE = ['image/jpeg', 'image/png'];

/**
 * 브라우저에서 줄이고 → 크기를 재고 → 서버 액션으로 올린다. 실패하면 메시지를 던진다.
 *
 * `forShare`: 대표·공유 그림처럼 공유 미리보기(OG)에도 쓰는 그림. WebP 대신 JPEG 로 줄인다.
 * 2026-11-30 운영: 300KB 넘는 대표 이미지가 WebP 로 바뀌어 저장됐고, OG 를 그리는
 * satori 가 WebP 를 못 그려 공유 미리보기가 하얗게 나갔다(HJ A안: 업로드를 JPG 로 + OG 안전장치).
 */
export const uploadStoryImageFile = async (
  file: File,
  alt: string,
  { forShare = false }: { forShare?: boolean } = {}
): Promise<StoryImage> => {
  const resized = await resizeAvatarFile(
    file,
    forShare
      ? {
          maxEdge: STORY_IMAGE_MAX_EDGE,
          name: 'story.jpg',
          type: 'image/jpeg',
          // 작아도 WebP 면 꼭 바꾼다(작은 PNG·JPG 는 그대로 둔다)
          ...(file.type === 'image/webp' ? { skipBelowBytes: 0 } : {}),
        }
      : { maxEdge: STORY_IMAGE_MAX_EDGE, name: 'story.webp' }
  );
  // 변환에 실패해 WebP 원본이 그대로 돌아온 경우 — 올려 봐야 공유 미리보기에 안 나온다
  if (forShare && !OG_DRAWABLE.includes(resized.type))
    throw new Error('대표·공유 그림은 JPG·PNG로 올려 주세요.');
  const { width, height } = await measure(resized);
  const form = new FormData();
  form.append('file', resized);
  const result = await uploadStoryImage(form);
  if (!result.ok) throw new Error(result.message);
  return { src: result.url, width, height, alt };
};
