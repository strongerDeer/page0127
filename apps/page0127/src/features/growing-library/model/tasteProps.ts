/**
 * 취향 소품 — 읽은 장르가 방을 꾸민다(HJ, 2026-12-07 "1번 좋아 지금 진행").
 *
 * 권수로 열리는 소품(milestones.ts)은 누구 방이나 같은 순서로 채워진다.
 * 취향 소품은 "무엇을 읽었는지"로 정해져서 방마다 달라진다 — 이게 다른 기록 앱 책장과 다른 점이다.
 *
 * 장르는 책의 분류 경로(YES24·알라딘: 국내도서>소설/시/희곡>한국소설)에서 읽는다.
 * 경로를 **뒤(가장 좁은 분류)부터** 본다: "소설/시/희곡>한국시"는 시집이지 소설이 아니다.
 */
export type TasteId =
  | 'candle'
  | 'flowers'
  | 'frame'
  | 'science-globe'
  | 'development-laptop'
  | 'travel-map'
  | 'travel-postcards'
  | 'astronomy-telescope'
  | 'plants-pot'
  | 'teapot'
  | 'flask'
  | 'hourglass'
  | 'brushes'
  | 'plaster-bust'
  | 'trophy';

type TasteRule = { id: TasteId; genre: string; label: string; match: RegExp };

const BOOK_TOPIC_RULES = [
  {
    id: 'travel-postcards',
    genre: '여행 에세이',
    label: '엽서 꽂이',
    match:
      /여행.*(?:에세이|산문|수필|기행문)|(?:에세이|산문|수필|기행문).*여행/,
  },
  {
    id: 'astronomy-telescope',
    genre: '천문학',
    label: '망원경',
    match: /천문|천체|별자리|우주\s*과학/,
  },
  {
    id: 'plants-pot',
    genre: '식물·원예',
    label: '식물 화분',
    match:
      /(?:^|[^동])식물|원예|가드닝|정원\s*(?:관리|가꾸기|디자인)|화훼|분재/,
  },
] as const satisfies readonly TasteRule[];

export type BookTopicId = (typeof BOOK_TOPIC_RULES)[number]['id'];
export const BOOK_TOPIC_IDS = BOOK_TOPIC_RULES.map(({ id }) => id);

/** 위에서부터 먼저 맞는 규칙 — 좁은 장르(시·에세이·여행)를 넓은 장르(문학)보다 먼저 둔다 */
const GENRE_RULES: TasteRule[] = [
  {
    id: 'flowers',
    genre: '시',
    label: '꽃병',
    match: /(^|\s|한국|외국|일본)시$|시집/,
  },
  { id: 'frame', genre: '에세이', label: '작은 액자', match: /에세이|산문/ },
  { id: 'travel-map', genre: '여행', label: '세계지도', match: /여행/ },
  {
    id: 'teapot',
    genre: '요리·살림',
    label: '찻주전자',
    match: /요리|살림|음식/,
  },
  {
    id: 'development-laptop',
    genre: '개발',
    label: '노트북',
    match:
      /프로그래밍|(?:소프트웨어|웹|앱|모바일|게임|서버|백엔드|프론트엔드)\s*개발|개발\s*도구|알고리즘|자료\s*구조|데이터베이스|devops/i,
  },
  {
    id: 'science-globe',
    genre: '과학',
    label: '지구본',
    match:
      /^(?:자연\s*)?과학|^(?:물리학|화학|생물학|지구과학|천문학)(?:$|[\s/])/,
  },
  {
    id: 'flask',
    genre: '과학·IT',
    label: '플라스크',
    match: /과학|IT|컴퓨터|수학|공학/,
  },
  {
    id: 'brushes',
    genre: '예술',
    label: '붓꽂이',
    match: /예술|미술|디자인|사진|음악|대중문화/,
  },
  {
    id: 'trophy',
    genre: '경제·자기계발',
    label: '트로피',
    match: /경제|경영|자기계발|재테크/,
  },
  {
    id: 'hourglass',
    genre: '인문·역사',
    label: '모래시계',
    match: /인문|역사|철학|사회|정치|종교/,
  },
  {
    id: 'candle',
    genre: '소설',
    label: '촛대',
    match: /소설|희곡|문학|추리|판타지/,
  },
];

const PLASTER_BUST_RULE = {
  id: 'plaster-bust',
  genre: '미술·조각',
  label: '다비드 석고상',
  match: /(?:^|[\s/·])(?:(?:한국|서양|동양|현대|근대|세계)\s*)?(?:미술(?:사|관|이론|비평|감상|작품|전시)?|조각(?:사|가|작품)?|조소|회화|전시(?:회)?)(?:$|[\s/·(])/u,
} as const satisfies TasteRule;
const NON_VISUAL_ART = /음악|사진|대중문화|영화|공연|연극|무용|만화|라이트\s*노벨/u;
const LITERARY_SCIENCE_FICTION = /^(?:과학\s*소설|SF\s*소설|SF(?:$|[\s(/]))/iu;

export const TASTE_RULES = [...BOOK_TOPIC_RULES, ...GENRE_RULES, PLASTER_BUST_RULE];

export const isTaste = (id: unknown): id is TasteId =>
  TASTE_RULES.some((rule) => rule.id === id);

export const TASTE_LABEL: Record<TasteId, string> = Object.fromEntries(
  TASTE_RULES.map((rule) => [rule.id, rule.label])
) as Record<TasteId, string>;

export const SHELF_TASTES = [
  'astronomy-telescope',
  'candle',
  'flowers',
  'frame',
  'teapot',
  'flask',
  'brushes',
  'plaster-bust',
  'trophy',
  'hourglass',
] as const satisfies readonly TasteId[];

export type ShelfTasteId = (typeof SHELF_TASTES)[number];

export const isShelfTaste = (id: unknown): id is ShelfTasteId =>
  SHELF_TASTES.some((taste) => taste === id);

export const TASTE_GENRE: Record<TasteId, string> = Object.fromEntries(
  TASTE_RULES.map((rule) => [rule.id, rule.genre])
) as Record<TasteId, string>;

/** 이 장르 책을 몇 권 읽으면 소품이 생기나 */
export const TASTE_THRESHOLD = 3;

const categorySegments = (category: string | null | undefined) =>
  (category ?? '')
    .trim()
    .replace(/^(?:국내|외국)도서\s*[-–—]\s*/u, '')
    .split('>')
    .map((segment) => segment.trim())
    .filter(Boolean)
    .reverse();

type TasteBook = { id?: string; category?: string | null; is_public?: boolean };

const isPlasterBustBook = ({ category, is_public }: TasteBook) => {
  if (is_public !== true) return false;
  for (const segment of categorySegments(category)) {
    if (NON_VISUAL_ART.test(segment)) return false;
    if (PLASTER_BUST_RULE.match.test(segment)) return true;
  }
  return false;
};

export const tasteOf = (
  category: string | null | undefined
): TasteId | null => {
  const segments = categorySegments(category);
  const topic = BOOK_TOPIC_RULES.find((rule) =>
    rule.match.test(segments.join('>'))
  );
  if (topic) return topic.id;
  for (const segment of segments) {
    if (LITERARY_SCIENCE_FICTION.test(segment)) return 'candle';
    const rule = GENRE_RULES.find((item) => item.match.test(segment));
    if (rule) return rule.id;
  }
  return null;
};

export const TASTE_EVIDENCE = {
  candle: { title: '이 촛대를 만든 책', panelId: 'gl-candle-shelf' },
  flowers: { title: '이 꽃병을 만든 책', panelId: 'gl-flowers-shelf' },
  frame: { title: '이 작은 액자를 만든 책', panelId: 'gl-frame-shelf' },
  teapot: { title: '이 찻주전자를 만든 책', panelId: 'gl-teapot-shelf' },
  flask: { title: '이 플라스크를 만든 책', panelId: 'gl-flask-shelf' },
  brushes: { title: '이 붓꽂이를 만든 책', panelId: 'gl-brushes-shelf' },
  'plaster-bust': { title: '이 석고상을 만든 책', panelId: 'gl-plaster-bust-shelf' },
  trophy: { title: '이 트로피를 만든 책', panelId: 'gl-trophy-shelf' },
  hourglass: { title: '이 모래시계를 만든 책', panelId: 'gl-hourglass-shelf' },
  'science-globe': {
    title: '이 지구본을 만든 책',
    panelId: 'gl-science-shelf',
  },
  'development-laptop': {
    title: '이 노트북을 만든 책',
    panelId: 'gl-development-shelf',
  },
  'travel-map': { title: '이 세계지도를 만든 책', panelId: 'gl-travel-shelf' },
  'travel-postcards': {
    title: '이 엽서 꽂이를 만든 책',
    panelId: 'gl-postcards-shelf',
  },
  'astronomy-telescope': {
    title: '이 망원경을 만든 책',
    panelId: 'gl-telescope-shelf',
  },
  'plants-pot': { title: '이 화분을 만든 책', panelId: 'gl-plants-shelf' },
  'cat-visit': { title: '고양이를 부른 책', panelId: 'gl-cat-shelf' },
  'author-shelf': { title: '이 작가의 책', panelId: 'gl-author-shelf' },
} as const;

export type TasteEvidenceId = keyof typeof TASTE_EVIDENCE;

const CAT_SUBJECT = /고양이|\b(?:cats?|felines?)\b/i;

/** 소품의 근거는 상세를 볼 수 있는 완독 기록만 받는다. */
export const tasteEvidenceBooks = <
  T extends TasteBook & { title?: string; detail?: unknown },
>(
  completedBooks: T[],
  id: TasteEvidenceId
): T[] => {
  const evidence = completedBooks.filter((book) => {
    if (!book.detail) return false;
    if (id === 'cat-visit')
      return (
        CAT_SUBJECT.test(book.title ?? '') ||
        CAT_SUBJECT.test(book.category ?? '')
      );
    return id === 'plaster-bust' ? isPlasterBustBook(book) : tasteOf(book.category) === id;
  });
  return id === 'cat-visit' || evidence.length >= TASTE_THRESHOLD
    ? evidence
    : [];
};

export type TasteCount = { id: TasteId; count: number };

// 완독 순으로 넘어온 기록에서 각 취향의 세 번째 책을 기억한다.
// 같은 책이 붓꽂이와 석고상을 함께 열어도 두 보상을 모두 보존한다.
const collectTastes = (books: TasteBook[]) => {
  const counts = new Map<TasteId, number>();
  const earned = new Map<TasteId, string | undefined>();
  const add = (id: TasteId, book: TasteBook) => {
    const count = (counts.get(id) ?? 0) + 1;
    counts.set(id, count);
    if (count === TASTE_THRESHOLD) earned.set(id, book.id);
  };
  for (const book of books) {
    const id = tasteOf(book.category);
    if (id) add(id, book);
    if (isPlasterBustBook(book)) add('plaster-bust', book);
  }
  return { counts, earned };
};

/** 장르별 권수 — 많은 순(같으면 규칙 순서) */
export const tasteCounts = (books: TasteBook[]): TasteCount[] => {
  const { counts } = collectTastes(books);
  const order = TASTE_RULES.map((rule) => rule.id);
  return [...counts.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort(
      (a, b) => b.count - a.count || order.indexOf(a.id) - order.indexOf(b.id)
    );
};

export const unlockedTastes = (books: TasteBook[]) => {
  const { counts, earned } = collectTastes(books);
  return Array.from(earned, ([id, earnedBookId]) => ({ id, count: counts.get(id)!, earnedBookId }));
};

/** 곧 생길 취향 소품 — 아직 못 연 장르 중 기준에 가장 가까운 것 */
export const nextTaste = (
  books: TasteBook[]
): (TasteCount & { left: number }) | null => {
  const pending = tasteCounts(books).filter(
    (taste) => taste.count < TASTE_THRESHOLD
  );
  if (!pending.length) return null;
  return { ...pending[0], left: TASTE_THRESHOLD - pending[0].count };
};
