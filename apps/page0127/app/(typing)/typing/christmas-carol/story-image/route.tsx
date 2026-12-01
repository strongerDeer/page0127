import { typingStoryImageResponse } from '@/features/typing/server/storyImage';

// 크리스마스 캐럴 온라인 필사 결과 스토리 이미지 (1080×1920) — 어린 왕자와 같은 그림, 책 이름·주소만 다르다.
//
// GET /typing/christmas-carol/story-image?lang=en&k=<쪽 열쇠>&cpm=<타수>&acc=<정확도>&t=<초>[&j=1]
//
// lang 으로 원고(영어/한국어)를 고른다 — 같은 쪽 열쇠('1-0')가 언어마다 다른 글이라서.
// 아직 열리지 않은 언어나 없는 쪽은 404(features/typing/server/storyImage.tsx).

export const GET = (request: Request) =>
  typingStoryImageResponse(
    request,
    new URL(request.url).searchParams.get('lang') === 'ko'
      ? 'christmas-carol-ko'
      : 'christmas-carol-en'
  );
