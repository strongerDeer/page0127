export const STORY_VIDEO_BUCKET = 'story-videos';
export const MAX_STORY_VIDEO_BYTES = 50_000_000;
export const STORY_VIDEO_TYPE = 'video/mp4';

const UUID_SOURCE = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const UUID = new RegExp(`^${UUID_SOURCE}$`);
const VIDEO_MARKER = new RegExp(
  `^\\[\\[영상 (${UUID_SOURCE})/(${UUID_SOURCE})\\]\\]$`
);
const POSTER_REFERENCE = new RegExp(
  `^\\[video-(${UUID_SOURCE})\\]: <(data:image/webp;base64,UklGR[A-Za-z0-9+/]{1,7990}={0,2})> "(\\d{1,4})x(\\d{1,4})"$`
);

export const isStoryVideoId = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value);

export const storyVideoMarker = (storyId: string, videoId: string) =>
  `[[영상 ${storyId}/${videoId}]]`;

export const parseStoryVideo = (value: string) => {
  const match = VIDEO_MARKER.exec(value);
  return match ? { storyId: match[1], videoId: match[2] } : null;
};

/** Existing video markers stay intact. Markdown references keep small posters in the story body. */
export const collectStoryVideoPosters = (body: string) => {
  const posters = new Map<
    string,
    { src: string; width: number; height: number }
  >();
  for (const line of body.split(/\r?\n/)) {
    const match = POSTER_REFERENCE.exec(line);
    if (!match) continue;
    const [, id, src, width, height] = match;
    if (+width > 0 && +height > 0 && !posters.has(id)) {
      posters.set(id, { src, width: +width, height: +height });
    }
  }
  return posters;
};

export const storyVideoPath = (storyId: string, videoId: string) =>
  `${storyId}/${videoId}.mp4`;

export const storyVideoUrl = (storyId: string, videoId: string) =>
  `/api/story-videos/${storyId}/${videoId}`;

export const isStoryVideoUpload = (size: unknown, type: unknown) =>
  typeof size === 'number' &&
  Number.isInteger(size) &&
  size > 0 &&
  size <= MAX_STORY_VIDEO_BYTES &&
  type === STORY_VIDEO_TYPE;
