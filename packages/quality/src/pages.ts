// 측정 페이지 키 → 사람이 읽는 이름.
//
// 키(home·library…)는 기록에 저장되는 식별자라 바꾸면 지난 기록과 이어지지 않는다.
// 그래서 키는 그대로 두고, 화면과 리포트에서만 이 이름을 쓴다.
// 이름은 사이트 메뉴(☰ 목차·푸터)와 같게 맞춘다 — 메뉴 이름이 바뀌면 여기도 바꾼다.
// ⚠️ library 는 내 서재가 아니라 전체 도서(/books/all)다. 내 서재는 profile 이다.
//
// config.ts 에 페이지를 더하면 여기에도 이름을 넣는다. 빠지면 키가 그대로 보인다.
export const PAGE_LABELS: Readonly<Record<string, string>> = {
  blog: '책 이야기',
  story: '책 이야기 상세',
  login: '로그인',
  taste: '독서 성향 테스트',
  calendar: '책 달력',
  home: '메인',
  updates: '공지·업데이트',
  library: '전체 도서',
  profile: '공개 서재',
  detail: '서재 책 상세',
  bookinfo: '공개 책 정보',
  sentence: '오늘의 문장',
  typing: '어린 왕자 필사',
  'typing-carol': '크리스마스 캐럴 필사',
  'room-owner': '내 자라는 서재',
  'room-public': '공개 자라는 서재',
};

/** 키의 한글 이름. 표에 없는 키(예전 기록의 about 등)는 키를 그대로 돌려준다. */
export const pageLabel = (name: string): string => PAGE_LABELS[name] ?? name;

// 회원 화면은 실제 내용이 나타나는 시간을 잰다. 로그인으로 돌아가거나 빈 피드면 성공으로 세지 않는다.
export const MEMBER_PAGES = [
  {
    name: 'feed',
    label: '라운지',
    path: '/feed',
    selector: 'main article button[aria-pressed]',
  },
  {
    name: 'mine',
    label: '내 서재',
    path: '/demo_reader',
    selector: 'main a[href="/library/manage"]',
  },
  {
    name: 'add',
    label: '책 추가',
    path: '/books/add',
    selector: 'main input[type="text"]',
  },
  {
    name: 'search',
    label: '리더 찾기',
    path: '/search',
    selector: 'main input',
  },
  {
    name: 'notifications',
    label: '알림',
    path: '/notifications',
    selector: 'main [aria-label="알림 필터"]',
  },
  {
    name: 'settings',
    label: '설정',
    path: '/settings',
    selector: 'main input[type="email"]',
  },
] as const;

const roomShelf = 'main svg[data-room-style] [data-layer="shelves"]';

// 공개 경로는 로그인한 주인 컨텍스트에서 열면 내 방으로 리다이렉트된다.
export const ROOM_PAGES = [
  {
    name: 'room-owner',
    path: '/library/room',
    selector: roomShelf,
    guest: false,
  },
  {
    name: 'room-public',
    path: null,
    selector: roomShelf,
    guest: true,
  },
] as const;
