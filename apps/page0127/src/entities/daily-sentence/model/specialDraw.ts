import { sentenceThemeFor } from './specialDay';

/**
 * 특별한 날에 뽑은 문장 — 서재 캘린더·문장 보관함에서 당근 대신 다른 아이콘을 그린다 (HJ 2026-12-04, 세트 2)
 *
 * - christmas: 12/24·25(KST)에 뽑은 날 → 선물 상자
 * - year-first: 그해 처음 뽑은 날이 1월이면 → 원형 해 ("2027 첫 문장")
 *
 * 왜 DB에 칸을 두지 않고 여기서 계산하나
 * - 두 화면 모두 주인의 뽑은 기록(sentence_draws)을 이미 전부 받는다. "그해 첫 뽑기"는
 *   그 목록에서 언제든 다시 계산되는 파생 데이터라 따로 저장하면 원본과 어긋날 곳만 늘어난다.
 * - 크리스마스 날짜는 /sentence 테마와 같은 표(specialDay.ts)를 쓴다 — 날짜가 한 곳에만 있게.
 */
export type SpecialDrawKind = 'christmas' | 'year-first';

/** 'YYYY-MM-DD' 목록 → 특별한 날만 담은 Map. 평범한 날은 들어가지 않는다 */
export const buildSpecialDraws = (
  draws: ReadonlyArray<{ draw_date: string }>
): Map<string, SpecialDrawKind> => {
  // 해마다 가장 이른 날 — 'YYYY-MM-DD' 는 문자열 비교가 곧 날짜 비교다
  const firstByYear = new Map<string, string>();
  for (const { draw_date } of draws) {
    const year = draw_date.slice(0, 4);
    const first = firstByYear.get(year);
    if (!first || draw_date < first) firstByYear.set(year, draw_date);
  }

  const result = new Map<string, SpecialDrawKind>();
  for (const { draw_date } of draws) {
    if (sentenceThemeFor(draw_date) === 'christmas') {
      result.set(draw_date, 'christmas');
    }
  }
  // 1월에 시작한 해만 — 2월 이후의 첫 뽑기는 평범한 날(HJ: "그해 1월에만")
  for (const first of firstByYear.values()) {
    if (first.slice(5, 7) === '01') result.set(first, 'year-first');
  }
  return result;
};

/** 그날 문장 칸의 제목 — 평범한 날은 '오늘의 문장' */
export const specialDrawTitle = (
  kind: SpecialDrawKind | undefined,
  drawDate: string
): string => {
  if (kind === 'christmas') return '크리스마스에 펼친 문장';
  if (kind === 'year-first') return `${drawDate.slice(0, 4)} 첫 문장`;
  return '오늘의 문장';
};
