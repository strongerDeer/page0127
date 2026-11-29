/**
 * 독서 성향 타입 카탈로그 — 8계열 × 2 = 16개 세부 타입
 *
 * 학습 포인트:
 * - AI가 자유 생성하던 personality_type을 고정 카탈로그에서 고르게 해
 *   결과의 일관성(브랜드 언어)과 재사용성(뱃지·궁합·공유)을 확보한다
 * - "~하는 사람" 시리즈 — 브랜드 카피("책장을 보면, 그 사람이 보인다")와 톤 통일
 * - 색은 계열이 정한다 — 세부 타입이 바뀌어도 계열 색이 같아
 *   취향의 변화 기록에서 "큰 흐름은 그대로"가 색으로 읽힌다
 * - criteria 는 AI 판단 기준이자, 근거가 될 데이터가 무엇인지의 선언이다.
 *   입력만으로 확인할 수 없는 타입은 requires 로 선택지에서 미리 뺀다
 *   (예: 완독 몇 권 없는 사람에게 "다독형"은 추측일 뿐이다 — 2026-11-29 프롬프트 점검)
 */

/** 성향 계열 — 예전 8타입의 이름을 그대로 물려받아 지난 분석·첫인상과 언어가 이어진다 */
export type PersonalityFamily = {
  name: string;
  /**
   * 계열 배지 색상 (브랜드 스카이블루 램프 + 카테고리 구분용 chart 컬러에서만 선택)
   * app/globals.css의 --chart-1~7, 브랜드 팔레트 5단계 참조 — Tailwind 기본 팔레트 사용 금지
   */
  color: string;
};

export const PERSONALITY_FAMILIES: PersonalityFamily[] = [
  { name: '이야기에 사는 사람', color: '#1e69cb' }, // 브랜드 진한 블루 — 중심 톤
  { name: '마음의 결을 읽는 사람', color: '#7a5cf0' }, // 바이올렛 (chart-7) — 내면·감정
  { name: '세상을 넓히는 사람', color: '#74b0ff' }, // 라이트 스카이 (chart-3) — 개방감
  { name: '한 우물을 깊이 파는 사람', color: '#0455bf' }, // 가장 진한 남색 — 깊이·집중
  { name: '쉬지 않고 페이지를 넘기는 사람', color: '#438ef2' }, // 밝은 블루 — 속도감
  { name: '좋은 문장을 오래 곱씹는 사람', color: '#5b6b8c' }, // 슬레이트 네이비 (chart-5) — 여운
  { name: '내일의 나를 준비하는 사람', color: '#2d78db' }, // 브랜드 블루 램프 — 전진
  { name: '위로를 수집하는 사람', color: '#14b8a6' }, // 틸 (chart-6) — 온기·편안함
];

/** 타입을 고르는 데 필요한 근거 — 통계로 세는 것만 조건으로 둔다(해석은 AI 몫) */
export type PersonalityTypeStats = {
  /** 분석에 들어가는, 점수 있는 완독 책 수 */
  ratedBooksCount: number;
  /** 같은 저자가 가장 많이 나온 횟수 */
  maxSameAuthorCount: number;
  /** 메모를 남긴 책 수 */
  memoBooksCount: number;
};

export type ReadingPersonalityType = {
  /** 타입 이름 — personality_type 컬럼에 그대로 저장된다 */
  name: string;
  /** 소속 계열 이름 — PERSONALITY_FAMILIES 의 name */
  family: string;
  /** AI가 이 타입을 고르는 판단 기준 */
  criteria: string;
  /** 계열 색 — 계열에서 복사해 둔다(화면·배지가 타입만 들고 다니므로) */
  color: string;
  /** 이 근거가 없으면 선택지에서 뺀다 — 전부 만족해야 한다 */
  requires?: Partial<{
    minRatedBooks: number;
    minSameAuthorBooks: number;
    minMemoBooks: number;
  }>;
};

const familyColor = (name: string): string => {
  const family = PERSONALITY_FAMILIES.find((f) => f.name === name);
  // 카탈로그 오타는 조용히 기본색으로 넘어가지 않고 여기서 바로 터뜨린다
  if (!family) throw new Error(`성향 계열에 없는 이름: ${name}`);
  return family.color;
};

/** 계열 이름을 한 번만 적고 색을 물려받는 헬퍼 */
const type = (
  family: string,
  name: string,
  criteria: string,
  requires?: ReadingPersonalityType['requires']
): ReadingPersonalityType => ({
  name,
  family,
  criteria,
  color: familyColor(family),
  ...(requires && { requires }),
});

export const READING_PERSONALITY_TYPES: ReadingPersonalityType[] = [
  type(
    '이야기에 사는 사람',
    '인물 곁에 오래 머무는 사람',
    '소설 중심이고, 인물의 내면·관계를 따라가는 작품에 높은 점수가 모임'
  ),
  type(
    '이야기에 사는 사람',
    '다음 장이 궁금한 사람',
    '소설 중심이고, 전개와 몰입이 강한 서사(미스터리·SF·장르물 등)에 높은 점수가 모임'
  ),
  type(
    '마음의 결을 읽는 사람',
    '마음의 지도를 그리는 사람',
    '심리·마음의 구조를 다루는 책 비중이 높음'
  ),
  type(
    '마음의 결을 읽는 사람',
    '남의 하루에 귀 기울이는 사람',
    '일상과 경험을 담은 에세이 비중이 높음'
  ),
  type(
    '세상을 넓히는 사람',
    '세상의 작동 원리를 묻는 사람',
    '과학·사회·기술 등 세상이 돌아가는 원리를 설명하는 교양서 중심'
  ),
  type(
    '세상을 넓히는 사람',
    '지나간 시간에서 답을 찾는 사람',
    '역사·인물 이야기 비중이 높음'
  ),
  type(
    '한 우물을 깊이 파는 사람',
    '한 분야를 끝까지 파는 사람',
    '한 분야가 분석 목록의 절반 이상을 차지함'
  ),
  type(
    '한 우물을 깊이 파는 사람',
    '한 작가를 따라 읽는 사람',
    '같은 저자의 책이 3권 이상 보임',
    { minSameAuthorBooks: 3 }
  ),
  type(
    '쉬지 않고 페이지를 넘기는 사람',
    '장르를 가리지 않는 사람',
    '여러 분야에 고르게 퍼져 있고 특정 분야에 치우치지 않음',
    { minRatedBooks: 15 }
  ),
  type(
    '쉬지 않고 페이지를 넘기는 사람',
    '읽기가 습관이 된 사람',
    '분야보다 꾸준히 읽는 것 자체가 두드러짐 — 최근 완독이 끊기지 않고 이어짐',
    { minRatedBooks: 15 }
  ),
  type(
    '좋은 문장을 오래 곱씹는 사람',
    '밑줄을 모으는 사람',
    '시·산문 등 문장을 모으게 되는 책이 많고, 메모를 남긴 책이 여럿임',
    { minMemoBooks: 2 }
  ),
  type(
    '좋은 문장을 오래 곱씹는 사람',
    '문체를 음미하는 사람',
    '문체가 뚜렷한 작가의 작품에 높은 점수가 모임'
  ),
  type(
    '내일의 나를 준비하는 사람',
    '일의 기술을 모으는 사람',
    '실무·커리어 등 바로 쓰는 지식을 다루는 책 중심'
  ),
  type(
    '내일의 나를 준비하는 사람',
    '생각의 틀을 다시 짜는 사람',
    '사고법·관점 전환을 다루는 자기계발·교양서 중심'
  ),
  type(
    '위로를 수집하는 사람',
    '쉼표를 찾는 사람',
    '쉼과 회복을 다루는 책으로 호흡을 고르는 흐름이 보임'
  ),
  type(
    '위로를 수집하는 사람',
    '다정함을 모으는 사람',
    '따뜻한 이야기·위로의 문장을 담은 책에 높은 점수가 모임'
  ),
];

/**
 * 이 사용자의 기록으로 고를 수 있는 타입만 남긴다.
 * 근거가 안 되는 타입을 선택지(스키마 enum)에서 미리 빼는 게,
 * AI 에게 "책이 적으면 다독형을 고르지 마세요"라고 말로 비는 것보다 확실하다.
 */
export const selectablePersonalityTypes = (
  stats: PersonalityTypeStats
): ReadingPersonalityType[] =>
  READING_PERSONALITY_TYPES.filter(({ requires }) => {
    if (!requires) return true;
    return (
      stats.ratedBooksCount >= (requires.minRatedBooks ?? 0) &&
      stats.maxSameAuthorCount >= (requires.minSameAuthorBooks ?? 0) &&
      stats.memoBooksCount >= (requires.minMemoBooks ?? 0)
    );
  });

/** 기본 색상 — 카탈로그에 없는 타입(AI 드리프트)이 오면 이걸로 대체 (text-subtle과 동일) */
const DEFAULT_COLOR = '#66779a';

/**
 * 성향 타입 이름으로 배지 색상을 찾는다.
 * 계열 이름(예전 8타입·첫인상·세분화 이전 분석)도 같은 규칙으로 색을 받는다.
 */
export const getPersonalityColor = (name: string): string =>
  READING_PERSONALITY_TYPES.find((t) => t.name === name)?.color ??
  PERSONALITY_FAMILIES.find((f) => f.name === name)?.color ??
  DEFAULT_COLOR;

/**
 * 타입이 속한 계열 이름.
 * 계열 이름 자체가 오면 그대로 돌려준다(세분화 이전 분석의 personality_type).
 * 카탈로그 밖 이름(AI 드리프트)은 null — 화면이 계열 줄을 그리지 않는다.
 */
export const getPersonalityFamilyName = (name: string): string | null =>
  READING_PERSONALITY_TYPES.find((t) => t.name === name)?.family ??
  PERSONALITY_FAMILIES.find((f) => f.name === name)?.name ??
  null;
