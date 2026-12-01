import { typingStoryImageResponse } from '@/features/typing/server/storyImage';

// 어린 왕자 온라인 필사 결과 스토리 이미지 (1080×1920) — 결과 창의 공유 버튼이 받아 간다(HJ 2026-11-30 A안).
//
// GET /typing/little-prince/story-image?k=<쪽 열쇠>&cpm=<타수>&acc=<정확도>&t=<초>[&j=1]
//
// 검사·순위·캐시 규칙은 작품마다 같아서 features/typing/server/storyImage.tsx 에 모았다(2026-12-01 캐럴 추가).
// runtime 을 지정하지 않는다 = Node.js 런타임 (next/og 번들이 Edge 한도를 넘는다 — theme.ts).

export const GET = (request: Request) =>
  typingStoryImageResponse(request, 'little-prince');
