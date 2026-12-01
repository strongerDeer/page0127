// 측정 페이지 키 → 사람이 읽는 이름.
//
// 키(home·library…)는 기록에 저장되는 식별자라 바꾸면 지난 기록과 이어지지 않는다.
// 그래서 키는 그대로 두고, 화면과 리포트에서만 이 이름을 쓴다.
// 이름은 사이트 메뉴(☰ 목차·푸터)와 같게 맞춘다 — 메뉴 이름이 바뀌면 여기도 바꾼다.
// ⚠️ library 는 내 서재가 아니라 전체 도서(/books/all)다. 내 서재는 profile 이다.
//
// config.ts 에 페이지를 더하면 여기에도 이름을 넣는다. 빠지면 키가 그대로 보인다.
export const PAGE_LABELS: Readonly<Record<string, string>> = {
  home: "메인",
  updates: "공지·업데이트",
  library: "전체 도서",
  profile: "내 서재",
  detail: "내 서재 책 상세",
  bookinfo: "공개 책 정보",
  sentence: "오늘의 문장",
  typing: "어린 왕자 필사",
  "typing-carol": "크리스마스 캐럴 필사",
};

/** 키의 한글 이름. 표에 없는 키(예전 기록의 about 등)는 키를 그대로 돌려준다. */
export const pageLabel = (name: string): string => PAGE_LABELS[name] ?? name;
