import type { MetadataRoute } from 'next';

/*
  웹 앱 매니페스트 — 홈 화면에 추가하면 설치형 앱(standalone)으로 열린다.

  왜 'standalone' 인가 (2026-10-22, 'browser' 에서 바꿈):
  - **iOS 는 홈 화면에 추가한 standalone 앱에서만 웹푸시를 받는다.** 사파리 탭에서는
    Notification 권한 자체를 물을 수 없다. 'browser' 로 두면 iOS 사용자는 푸시를 못 받는다.
  - 예전에 'browser' 로 둔 이유는 "오프라인 대응 없이 주소창을 없애면 연결이 끊겼을 때
    빈 화면"이었다. 이제 서비스워커(public/sw.js)가 끊긴 페이지 이동에 /offline.html 을
    대신 내준다.

  그 밖의 역할은 그대로다:
  1. 홈 화면 아이콘의 **이름과 아이콘** — 없으면 `<title>` 전체가 이름으로 잘려 들어간다.
  2. 안드로이드 크롬의 상단바 색을 브랜드 색으로 맞춘다.
*/
const manifest = (): MetadataRoute.Manifest => ({
  // id 를 박아 두면 start_url 을 나중에 바꿔도 브라우저가 "같은 앱"으로 본다
  id: '/',
  name: 'page0127.',
  short_name: 'page0127.',
  // 홈 메타 설명 첫 문장과 같은 결 — "링크 하나로 책장"이 먼저, 해요체
  description:
    '앱 설치 없이 링크 하나로 책장을 보여 주는 독서 기록 서비스예요. 읽은 책을 꽂아 내 책장을 만들고 친구의 책장도 구경해 보세요.',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  lang: 'ko-KR',
  background_color: '#ffffff',
  // brand/symbol-bg = blue/600. 파비콘 바탕과 같은 색이어야 상단바-아이콘이 이어져 보인다
  theme_color: '#1e69cb',
  icons: [
    {
      // 투명 바탕 + 책 몸통 정가운데 사본. 심볼 원본(page0127-symbol.png)은 흰 바탕이
      // 들어 있어 Dock 에 흰 판이 생긴다
      src: '/brand/app-icon.png',
      sizes: '512x512',
      type: 'image/png',
    },
    {
      // 표지가 사각형을 꽉 채운 사본. OS 가 원·둥근 사각형으로 잘라 쓴다.
      // 없으면 macOS 26 은 투명 아이콘을 회색 판에 넣어 다른 앱보다 작아 보인다
      src: '/brand/app-icon-maskable.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
    {
      // app/icons/[size]/route.tsx — 크롬 설치 판정(192)·시작 화면(512)용 PNG
      src: '/icons/192',
      sizes: '192x192',
      type: 'image/png',
    },
    {
      src: '/icons/512',
      sizes: '512x512',
      type: 'image/png',
    },
    {
      // app/apple-icon.tsx 가 만드는 PNG. 확장자 없는 경로로 서빙된다
      src: '/apple-icon',
      sizes: '180x180',
      type: 'image/png',
    },
  ],
});

export default manifest;
