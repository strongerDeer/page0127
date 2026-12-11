import {
  type MainCategory,
  mapToMainCategory,
} from '@/shared/lib/categoryMapper';

import {
  PERSONALITY_FAMILIES,
  type PersonalityFamily,
} from './personalityTypes';

/** 홈 부제의 약속 — "기억나는 책 세 권을 골라보세요" */
export const FIRST_IMPRESSION_MIN_BOOKS = 3;

type TypeName =
  | '이야기에 사는 사람'
  | '마음의 결을 읽는 사람'
  | '세상을 넓히는 사람'
  | '내일의 나를 준비하는 사람'
  | '쉬지 않고 페이지를 넘기는 사람';

/**
 * 대분류 → 성향 계열. AI 취향 노트와 같은 카탈로그의 **계열** 이름을 쓴다 —
 * 고르기만으로는 세부 타입(별점·메모가 필요)까지 알 수 없고, 가입 뒤 노트가
 * 세부 타입을 골라도 계열이 같으면 첫인상이 거짓말이 되지 않는다.
 * '기타'는 분류 불명이라 어느 쪽으로도 세지 않는다.
 */
const TYPE_BY_CATEGORY: Record<Exclude<MainCategory, '기타'>, TypeName> = {
  '소설/시/희곡': '이야기에 사는 사람',
  에세이: '마음의 결을 읽는 사람',
  인문학: '세상을 넓히는 사람',
  '사회/역사': '세상을 넓히는 사람',
  '과학/IT': '세상을 넓히는 사람',
  '예술/생활': '세상을 넓히는 사람',
  만화: '이야기에 사는 사람',
  자기계발: '내일의 나를 준비하는 사람',
  '경제/경영': '내일의 나를 준비하는 사람',
};

/** 서로 다른 성향이 이만큼 고르게 나오면 한쪽으로 기운 게 아니라 넓게 읽는 사람이다 */
const WIDE_SPECTRUM_TYPES = 3;

const findType = (name: TypeName): PersonalityFamily => {
  const family = PERSONALITY_FAMILIES.find((f) => f.name === name);
  // 카탈로그 이름이 바뀌면 여기서 바로 터지게 한다 — 조용히 엉뚱한 타입을 내보내지 않는다
  if (!family) throw new Error(`성향 계열 카탈로그에 없는 이름: ${name}`);
  return family;
};

/**
 * 고른 책들의 첫인상 — 3권 미만이거나 분류되는 책이 없으면 null.
 *
 * @param categories 고른 순서대로의 원본 분류 문자열 (예: '국내도서-소설/시/희곡')
 *
 * 1. 책마다 대분류 → 성향 하나로 센다
 * 2. 가장 많은 성향이 첫인상. 동률이면 먼저 고른 책의 성향 (고른 순서가 곧 기억의 순서다)
 * 3. 단, 서로 다른 성향이 3개 이상이고 모두 같은 수라면 "넓게 읽는 사람"
 */
export const toFirstImpression = (
  categories: (string | null)[]
): PersonalityFamily | null => {
  if (categories.length < FIRST_IMPRESSION_MIN_BOOKS) return null;

  // Map 은 넣은 순서를 지킨다 → 처음 등장한 순서가 동률 판정 기준이 된다
  const counts = new Map<TypeName, number>();
  for (const category of categories) {
    const main = mapToMainCategory(category);
    if (main === '기타') continue;
    const name = TYPE_BY_CATEGORY[main];
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  if (counts.size === 0) return null;

  const values = [...counts.values()];
  const max = Math.max(...values);
  const isEven = values.every((v) => v === max);
  if (counts.size >= WIDE_SPECTRUM_TYPES && isEven) {
    return findType('쉬지 않고 페이지를 넘기는 사람');
  }

  const [top] = [...counts.entries()].find(([, count]) => count === max)!;
  return findType(top);
};

/**
 * 첫인상 카드의 짧은 풀이 — 이름 한 줄만 있으면 "이게 끝?"으로 읽혔다(2026-12-03 HJ A안).
 * 첫인상이 나올 수 있는 5계열만 쓴다. topics 는 잠긴 리포트 칸에 흐리게 깔리는 자리 표시 —
 * 실제 AI 리포트의 "좋아하는 주제" 칸과 같은 모양이라, 열면 비슷한 것이 나온다.
 */
export const FIRST_IMPRESSION_COPY: Record<
  TypeName,
  { blurb: string; topics: [string, string, string] }
> = {
  '이야기에 사는 사람': {
    blurb:
      '책을 덮고도 인물이 한동안 따라다니는 사람이에요. 줄거리보다 그 사람이 왜 그랬는지가 더 오래 남아요.',
    topics: ['인물', '관계', '성장'],
  },
  '마음의 결을 읽는 사람': {
    blurb:
      '남의 하루에서 내 마음을 발견하는 사람이에요. 큰 사건보다 작은 문장 하나에 오래 머물러요.',
    topics: ['일상', '마음', '위로'],
  },
  '세상을 넓히는 사람': {
    blurb:
      '모르던 세계를 알게 될 때 가장 즐거운 사람이에요. 한 권을 읽고 나면 궁금한 게 두 개 더 생겨요.',
    topics: ['역사', '과학', '사회'],
  },
  '내일의 나를 준비하는 사람': {
    blurb:
      '읽은 것을 내일 써먹을 때 보람을 느끼는 사람이에요. 밑줄 친 문장이 할 일 목록으로 바뀌어요.',
    topics: ['습관', '일', '돈'],
  },
  '쉬지 않고 페이지를 넘기는 사람': {
    blurb:
      '분야를 가리지 않고 손이 가는 사람이에요. 소설 다음에 과학책을 집어도 어색하지 않아요.',
    topics: ['호기심', '새 분야', '다양성'],
  },
};

/** 계열 이름으로 풀이 찾기 — 카탈로그의 다른 계열(첫인상으로는 안 나옴)이면 null */
export const toFirstImpressionCopy = (familyName: string) =>
  (
    FIRST_IMPRESSION_COPY as Record<
      string,
      (typeof FIRST_IMPRESSION_COPY)[TypeName]
    >
  )[familyName] ?? null;

/** 카드에 짧게 쓰는 분류 이름 — '소설/시/희곡'은 길어서 '소설'로 */
const SHORT_CATEGORY: Record<Exclude<MainCategory, '기타'>, string> = {
  '소설/시/희곡': '소설',
  에세이: '에세이',
  인문학: '인문학',
  '사회/역사': '사회·역사',
  '과학/IT': '과학·IT',
  '예술/생활': '예술·생활',
  만화: '만화',
  자기계발: '자기계발',
  '경제/경영': '경제·경영',
};

/**
 * "이렇게 봤어요" 근거 — 고른 책의 분류별 권수. 첫인상을 정한 바로 그 숫자라 거짓말이 없다.
 * 많은 순, 같으면 먼저 고른 순. '기타'는 첫인상 계산에서 빠지므로 여기서도 뺀다.
 *
 * @example toImpressionBasis(['국내도서-소설/시/희곡', '국내도서-에세이', '국내도서-소설/시/희곡'])
 *          // ['소설 2권', '에세이 1권']
 */
export const toImpressionBasis = (categories: (string | null)[]): string[] => {
  const counts = new Map<string, number>();
  for (const category of categories) {
    const main = mapToMainCategory(category);
    if (main === '기타') continue;
    const label = SHORT_CATEGORY[main];
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  // sort 는 안정 정렬 — 같은 권수면 Map 에 들어온 순서(먼저 고른 순)가 유지된다
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => `${label} ${count}권`);
};
