'use client';

import { type ComponentProps, useSyncExternalStore } from 'react';

import { StoryPreviewImage } from '@/entities/story/ui/StoryPreviewImage';

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/** 목록 썸네일은 장식용이다. 공유 메타데이터와 별도로 브라우저에서 lazy 이미지로 표시한다. */
export const StoryListThumbnail = (
  props: ComponentProps<typeof StoryPreviewImage>
) => {
  const hydrated = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot
  );
  if (!hydrated && /^https?:\/\//.test(props.src)) return null;
  return <StoryPreviewImage {...props} loading='lazy' />;
};
