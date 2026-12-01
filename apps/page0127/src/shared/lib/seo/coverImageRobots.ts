import type { Metadata } from 'next';

/**
 * 책 표지가 주인공인 페이지의 robots — 이미지 검색에 이 페이지의 그림을 올리지 않는다(noimageindex).
 *
 * 왜(2026-12-01 HJ "책표지는 우리 소유가 아니니까"): site:page0127.com 이미지 검색에
 * YES24 표지가 'page0127.' 결과로 떴다. 구글은 그림이 **어느 서버에 있든** 그 그림을 보여 준
 * 페이지 이름으로 결과를 붙인다.
 *
 * robots.txt·X-Robots-Tag 로 막지 않는 이유 — 표지 파일은 image.yes24.com(핫링크)이나
 * Supabase Storage(사본)에 있고 page0127.com 을 거치지 않는다(unoptimized). robots.txt 는
 * 호스트 단위라 남의 호스트 파일엔 힘이 없고, 응답 헤더도 우리가 붙일 수 없다.
 * 그래서 "그림을 보여 주는 페이지" 쪽에서 막는다.
 *
 * 대상: 홈·전체 도서·서재(app/(public) 레이아웃), 책 정보(/books/info). 블로그·문장·필사·소개는
 * 우리가 만든 그림(관계도 카드·지도 등)이 주인공이라 계속 색인되게 두고 여기 쓰지 않는다.
 *
 * ⚠️ Next.js metadata 는 layout→page 로 **얕게 병합**된다. 페이지가 robots 를 따로 주면
 * 레이아웃의 noimageindex 가 통째로 덮어써진다. 그래서 robots 를 주는 페이지는 반드시 이 함수로 만든다.
 */
export const coverPageRobots = ({
  index = true,
  follow = true,
}: { index?: boolean; follow?: boolean } = {}): NonNullable<
  Metadata['robots']
> => ({ index, follow, noimageindex: true });
