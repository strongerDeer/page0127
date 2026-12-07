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
  | 'globe'
  | 'teapot'
  | 'flask'
  | 'hourglass'
  | 'brushes'
  | 'trophy';

type TasteRule = { id: TasteId; genre: string; label: string; match: RegExp };

/** 위에서부터 먼저 맞는 규칙 — 좁은 장르(시·에세이·여행)를 넓은 장르(문학)보다 먼저 둔다 */
export const TASTE_RULES: TasteRule[] = [
  { id: 'flowers', genre: '시', label: '꽃병', match: /(^|\s|한국|외국|일본)시$|시집/ },
  { id: 'frame', genre: '에세이', label: '작은 액자', match: /에세이|산문/ },
  { id: 'globe', genre: '여행', label: '지구본', match: /여행/ },
  { id: 'teapot', genre: '요리·살림', label: '찻주전자', match: /요리|살림|음식/ },
  { id: 'flask', genre: '과학·IT', label: '플라스크', match: /과학|IT|컴퓨터|수학|공학/ },
  { id: 'brushes', genre: '예술', label: '붓 통', match: /예술|미술|디자인|사진|음악|대중문화/ },
  { id: 'trophy', genre: '경제·자기계발', label: '트로피', match: /경제|경영|자기계발|재테크/ },
  { id: 'hourglass', genre: '인문·역사', label: '모래시계', match: /인문|역사|철학|사회|정치|종교/ },
  { id: 'candle', genre: '소설', label: '촛대', match: /소설|희곡|문학|추리|판타지/ },
];

export const TASTE_LABEL: Record<TasteId, string> = Object.fromEntries(
  TASTE_RULES.map((rule) => [rule.id, rule.label])
) as Record<TasteId, string>;

export const TASTE_GENRE: Record<TasteId, string> = Object.fromEntries(
  TASTE_RULES.map((rule) => [rule.id, rule.genre])
) as Record<TasteId, string>;

/** 이 장르 책을 몇 권 읽으면 소품이 생기나 */
export const TASTE_THRESHOLD = 3;

export const tasteOf = (category: string | null | undefined): TasteId | null => {
  if (!category) return null;
  const segments = category
    .split('>')
    .map((segment) => segment.trim())
    .filter(Boolean)
    .reverse();
  for (const segment of segments) {
    const rule = TASTE_RULES.find((item) => item.match.test(segment));
    if (rule) return rule.id;
  }
  return null;
};

export type TasteCount = { id: TasteId; count: number };

/** 장르별 권수 — 많은 순(같으면 규칙 순서) */
export const tasteCounts = (
  books: { category?: string | null }[]
): TasteCount[] => {
  const counts = new Map<TasteId, number>();
  for (const book of books) {
    const id = tasteOf(book.category);
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const order = TASTE_RULES.map((rule) => rule.id);
  return [...counts.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || order.indexOf(a.id) - order.indexOf(b.id));
};

/** 방에 놓일 취향 소품 — 기준 권수를 넘은 장르만, 많이 읽은 순 */
export const unlockedTastes = (
  books: { category?: string | null }[]
): TasteCount[] =>
  tasteCounts(books).filter((taste) => taste.count >= TASTE_THRESHOLD);

/** 곧 생길 취향 소품 — 아직 못 연 장르 중 기준에 가장 가까운 것 */
export const nextTaste = (
  books: { category?: string | null }[]
): (TasteCount & { left: number }) | null => {
  const pending = tasteCounts(books).filter(
    (taste) => taste.count < TASTE_THRESHOLD
  );
  if (!pending.length) return null;
  return { ...pending[0], left: TASTE_THRESHOLD - pending[0].count };
};
