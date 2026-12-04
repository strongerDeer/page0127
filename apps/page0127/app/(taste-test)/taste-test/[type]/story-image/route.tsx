import { PRIVATE_IMAGE_CACHE_CONTROL, renderOg } from '@/shared/lib/og/render';
import { TasteTestStoryCard } from '@/shared/lib/og/TasteTestStoryCard';
import { readTasteTypeArt } from '@/shared/lib/og/tasteTypeArt';
import { STORY_SIZE } from '@/shared/lib/og/theme';

import { getTasteTestResult, TASTE_TAGS } from '@/entities/taste-test';

import { readPersonalResult } from '@/features/taste-test/lib/answerParam';

// 독서 성향 테스트 결과 스토리 이미지 (1080×1920) — 결과 화면 "결과 공유하기" 시트가 받아 간다(HJ 12/4 B안).
//
// GET /taste-test/{타입}/story-image[?a=<답 12자리>]
//
// 꼬리표는 내 답(?a=)으로만 계산된다 — 비로그인 결과는 DB 에 없어서(answerParam.ts) 주소가 유일한 근거다.
// 답이 없거나 이 타입과 맞지 않으면 꼬리표 없이 그린다. 같은 주소 = 같은 그림이라 공개 캐시(1시간)에 올린다.
// runtime 을 지정하지 않는다 = Node.js 런타임(next/og 번들이 Edge 한도를 넘는다, theme.ts 참조).

type Context = { params: Promise<{ type: string }> };

/** 체크 5개 중 앞 3개 — 카드 한 장에 다 넣으면 글이 빽빽해진다 */
const CHECK_COUNT = 3;

export const GET = async (request: Request, { params }: Context) => {
  const { type } = await params;
  const result = getTasteTestResult(type);
  if (!result) {
    return new Response('없는 결과', {
      status: 404,
      headers: { 'Cache-Control': PRIVATE_IMAGE_CACHE_CONTROL },
    });
  }

  const personal = readPersonalResult(
    new URL(request.url).searchParams.get('a'),
    result.slug
  );

  return renderOg(
    <TasteTestStoryCard
      art={readTasteTypeArt(result.slug)}
      name={result.name}
      tags={personal?.tags.map((t) => TASTE_TAGS[t].label) ?? []}
      checks={result.checks.slice(0, CHECK_COUNT)}
    />,
    STORY_SIZE
  );
};
