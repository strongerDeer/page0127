/**
 * 책 이야기 한 편 (stories 테이블) — /blog 는 "책 관련 이야기 블로그"(HJ 2026-11-24).
 *
 * - 책 한 권 글: 독후감 + 인물관계도. bookId 가 있다
 * - 독서 이야기: 독서 통계처럼 연결할 책이 없는 글. bookId 가 null, 책 제목·저자·별점도 비어 있다(DB CHECK)
 *
 * 어드민(/admin/stories)에서 쓰고 저장하면 바로 /blog 에 보인다(HJ 2026-11-23 C안).
 */
/** 책 후기 / 독서 정보 / 만든 이야기 / 전시·공간 — stories.kind */
export type StoryKind = 'review' | 'info' | 'making' | 'exhibition';

export type StoryImage = {
  /** story-images 버킷 공개 URL 또는 public/ 기준 경로(/images/stories/...). 업로드 때 미리 줄인 WEBP */
  src: string;
  width: number;
  height: number;
  alt: string;
};

/** 첫 차트의 큰 숫자 — "38.5%" 와 사람 그림(10명 중 몇 명) */
export type StoryLeadStat = {
  value: number;
  unit: string;
  label: string;
  /** 사람 그림(people) 차트였으면 10명 중 몇 명을 채울지(0~10, 소수) */
  people: number | null;
};

export type StoryCharacterGroup = {
  /** 묶음 이름 (예: "현재 · 2023") */
  name: string;
  people: { name: string; role: string }[];
};

/** 목록·책 정보 카드·사이트맵용 — 본문은 뺀다 */
export type StorySummary = {
  id: string;
  /** 주소: /blog/{slug} — 영문 소문자·숫자·하이픈 */
  slug: string;
  /** global_books.id — 책 정보 페이지(/books/info/[id])와 서로 잇는 열쇠. 책 없는 글은 null */
  bookId: string | null;
  /** 서재의 읽는 중인 책과 연결할 공개 도서 ISBN */
  bookIsbn: string | null;
  /** 검색에는 이름만 쓴다. 역할 설명은 상세 페이지에만 둔다. */
  characterNames: string[];
  /** 책 없는 글은 '' */
  bookTitle: string;
  /** 책 없는 글은 '' */
  author: string;
  /** 페이지 h1·검색 제목 */
  title: string;
  /** 검색 결과·공유 미리보기 설명 */
  description: string;
  /** 0 이면 별점을 그리지 않는다 */
  rating: number;
  /** 관계도 전체 그림. 없어도 카드(mapCards)가 있으면 관계도 칸을 그린다 */
  mapImage: StoryImage | null;
  /**
   * 관계도 카드(인스타 4:5 등) — 슬라이드로 보여 준다. 전체 그림이 있으면 폰에서만, 없으면 PC·폰 모두.
   * 목록 썸네일·사이트맵도 전체 그림이 없을 때 첫 카드를 쓰므로 요약에 둔다(카드 몇 장의 주소뿐이라 작다).
   */
  mapCards: StoryImage[];
  /**
   * 대표 이미지 — 목록 썸네일·공유 미리보기(og:image)에 쓴다. 본문에는 그리지 않는다(HJ 2026-11-27).
   * 없으면 목록은 관계도 윗부분·첫 차트 숫자, 공유는 자동 그림(share-image)
   */
  coverImage: StoryImage | null;
  /**
   * 공유 미리보기 전용 가로 그림(1200×630 권장) — 목록은 정사각형, 카톡은 가로라 한 장으로 둘 다 맞추기 어렵다
   * (HJ 2026-11-27 B안). DB 에는 cover_image.share 로 함께 저장한다(새 칸 X). 없으면 대표 이미지를 가운데 기준으로 자른다
   */
  shareImage: StoryImage | null;
  /** 목록 정사각형 썸네일에서 보일 곳 — CSS object-position("가로% 세로%") */
  coverPosition: string;
  /**
   * 글 종류(HJ 2026-12-07) — 목록 꼬리표, "독후감" 제목(책 후기만).
   * 책 후기는 늘 책이 있다(DB CHECK). 다른 분류는 책을 연결해도 "독후감" 제목 없이 책 카드만 보여준다.
   */
  kind: StoryKind;
  /**
   * 본문의 첫 숫자 차트(```chart) 요약 — 목록 오른쪽 작은 그림·공유 이미지에 쓴다.
   * 목록은 본문을 읽지 않으므로(캐시 크기) 어드민이 저장할 때 본문에서 뽑아 stories.lead_stat 에 둔다.
   */
  leadStat: StoryLeadStat | null;
  /** ISO 시각. 공개 글은 늘 있다 */
  publishedAt: string;
  updatedAt: string;
};

export type Story = StorySummary & {
  poll?: import('./poll').StoryPollConfig | null;
  /** 독후감 본문(마크다운) */
  body: string;
  /** null은 기본값, 빈 문자열은 자동 제목 숨김 */
  firstHeading?: string | null;
  /** 그림과 같은 내용을 글자로 — 검색엔진·AI 가 읽는 부분 */
  characters: StoryCharacterGroup[];
};
