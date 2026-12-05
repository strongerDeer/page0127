/**
 * 독서 궁합 타입 카탈로그
 *
 * 학습 포인트:
 * - 타입명을 AI 자유 생성에 맡기지 않고 점수 구간으로 서버에서 결정
 *   → 같은 점수는 항상 같은 타입 (일관성 = 브랜드 언어, 공유 시 비교 가능)
 * - 낮은 점수도 부정적이지 않게 — "안 맞는 사이"가 아니라 "서로를 넓혀줄 사이"
 */

export type CompatibilityTypeBand = {
  /** 구간 최소 점수 (이상) */
  min: number;
  /** 타입 이름 — compatibility_type 컬럼에 저장된다 */
  name: string;
  /** 타입 한 줄 설명 (UI 표시용) */
  tagline: string;
};

/** 점수 내림차순 — 앞에서부터 첫 매치를 사용한다 */
export const COMPATIBILITY_TYPE_BANDS: CompatibilityTypeBand[] = [
  {
    min: 90,
    name: '영혼의 책벗',
    tagline:
      '책장이 거울처럼 닮았어요. 서로의 다음 책이 궁금하지 않을 정도로요.',
  },
  {
    min: 75,
    name: '나란히 걷는 독서가',
    tagline: '같은 방향을 보며 걷지만, 각자의 속도가 있는 사이예요.',
  },
  {
    min: 60,
    name: '서로의 책장이 궁금한 사이',
    tagline: '겹치는 책 사이사이, 낯선 책들이 대화거리가 되어줄 거예요.',
  },
  {
    min: 40,
    name: '다른 결, 같은 마음',
    tagline: '읽는 책은 다르지만, 책을 사랑하는 마음은 닮았어요.',
  },
  {
    min: 0,
    name: '서로에게 새로운 세계',
    tagline: '겹치는 책이 거의 없다는 건, 빌려 읽을 책이 가장 많다는 뜻이에요.',
  },
];

/**
 * 점수(0-100)에 해당하는 궁합 타입을 반환
 */
export const getCompatibilityTypeByScore = (
  score: number
): CompatibilityTypeBand => {
  const clamped = Math.max(0, Math.min(100, score));
  return (
    COMPATIBILITY_TYPE_BANDS.find((band) => clamped >= band.min) ??
    COMPATIBILITY_TYPE_BANDS[COMPATIBILITY_TYPE_BANDS.length - 1]
  );
};

// ─── 16타입 (12/5) — 점수 4구간 × 결 4종 ───

/** 두 책장의 결 — AI 가 분석 결과에서 하나를 고르고, 이름은 점수와 합쳐 서버가 정한다 */
export const MATCH_KINDS = ['overlap', 'mood', 'field', 'pace'] as const;
export type MatchKind = (typeof MATCH_KINDS)[number];

export const isMatchKind = (value: unknown): value is MatchKind =>
  typeof value === 'string' &&
  (MATCH_KINDS as readonly string[]).includes(value);

type MatchBand = '75plus' | '60-74' | '40-59' | '0-39';

export type CompatibilityMatchType = {
  name: string;
  tagline: string;
  /** public/images/chemistry 안의 그림 */
  imageSrc: string;
};

const matchBandOf = (score: number): MatchBand =>
  score >= 75
    ? '75plus'
    : score >= 60
      ? '60-74'
      : score >= 40
        ? '40-59'
        : '0-39';

const MATCH_TYPES: Record<MatchBand, Record<MatchKind, [string, string]>> = {
  '75plus': {
    overlap: [
      '책장을 나눠 쓰는 사이',
      '같은 책이 나란히 꽂혀 있는, 책장이 거의 하나인 사이예요.',
    ],
    mood: [
      '같은 문장에 밑줄 긋는 사이',
      '다른 책을 읽어도 마음에 남는 문장은 닮은 사이예요.',
    ],
    field: [
      '다른 길로 같은 곳에 닿는 사이',
      '읽는 분야는 달라도 닿는 곳은 같은 사이예요.',
    ],
    pace: [
      '속도만 다른 독서 짝',
      '취향은 한 방향이고, 걸음만 조금 다를 뿐이에요.',
    ],
  },
  '60-74': {
    overlap: [
      '서로의 책장이 궁금한 사이',
      '겹치는 책 사이사이, 낯선 책들이 대화거리가 되어줄 거예요.',
    ],
    mood: [
      '비슷한 결을 찾아가는 사이',
      '책은 달라도 결이 닿아 있어서, 서로의 책장에서 닮은 결을 발견할 거예요.',
    ],
    field: [
      '낯선 책을 건네는 사이',
      '서로에게 낯선 분야가 새로운 책장을 열어 줄 거예요.',
    ],
    pace: [
      '천천히 맞춰 가는 사이',
      '읽는 속도가 달라도, 맞춰 가다 보면 같은 책에서 만나요.',
    ],
  },
  '40-59': {
    overlap: [
      '가끔 같은 책에서 만나는 사이',
      '대부분 다른 책을 읽지만, 가끔 같은 책에서 마주쳐요.',
    ],
    mood: [
      '마음은 닮은 다른 결',
      '읽는 책은 다르지만, 책을 사랑하는 마음은 닮았어요.',
    ],
    field: ['각자의 서가를 가진 사이', '각자 자기만의 서가를 가꾸는 사이예요.'],
    pace: [
      '느림과 빠름 사이',
      '한 사람은 천천히, 한 사람은 빠르게 읽어요. 서로의 리듬이 궁금해질 거예요.',
    ],
  },
  '0-39': {
    overlap: [
      '우연히 겹친 책 한 권',
      '겹친 한 권이 대화의 시작이 될 수 있어요.',
    ],
    mood: [
      '서로의 문이 열려 있는 사이',
      '결은 달라도 서로의 책장에 열린 문이 있어요.',
    ],
    field: [
      '서로에게 새로운 세계',
      '겹치는 책이 거의 없다는 건, 빌려 읽을 책이 가장 많다는 뜻이에요.',
    ],
    pace: [
      '빌려 읽을 책이 많은 사이',
      '서로의 책장에서 빌려 읽을 책이 한가득이에요.',
    ],
  },
};

/**
 * 점수와 결로 16타입 중 하나를 고른다. 결이 없으면(옛 분석 결과) null — 호출부가 5구간 이름으로 대신한다.
 */
export const getCompatibilityMatchType = (
  score: number,
  kind: unknown
): CompatibilityMatchType | null => {
  if (!isMatchKind(kind)) return null;
  const band = matchBandOf(Math.max(0, Math.min(100, score)));
  const [name, tagline] = MATCH_TYPES[band][kind];
  return {
    name,
    tagline,
    imageSrc: `/images/chemistry/match-${band}-${kind}.webp`,
  };
};
