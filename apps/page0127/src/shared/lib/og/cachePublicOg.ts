import { unstable_cache } from 'next/cache';

import 'server-only';

// 주소의 쿼리와 요청자 정보 대신, 확인된 공개 카드의 내용으로 그림을 재사용한다.
export async function cachePublicOg(
  keyParts: string[],
  tags: string[],
  render: () => Promise<Response>
): Promise<Response> {
  const getPng = unstable_cache(
    async () => {
      const response = await render();
      return Buffer.from(await response.arrayBuffer()).toString('base64');
    },
    ['public-og-png-v1', ...keyParts],
    { revalidate: 3600, tags }
  );
  const png = Uint8Array.from(Buffer.from(await getPng(), 'base64'));

  return new Response(png, {
    headers: {
      'Content-Type': 'image/png',
      // 공개 철회와 평점 변경이 외부 공유 캐시에 머무는 시간을 제한한다.
      'Cache-Control': 'public, max-age=0, s-maxage=60, must-revalidate',
    },
  });
}
