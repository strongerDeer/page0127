import type { AutobiographyFacts } from './types';

/**
 * 독서 자서전을 열 수 있는가 — 클라이언트도 import 하니 서버 모듈을 가져오지 않는다.
 *
 * 2026-11-29 HJ 결정:
 * - 처음엔 어드민(HJ)만 연다. 글 품질을 HJ 서재로 다듬은 뒤 넓힌다
 * - 한 해에 한 권 저장. 같은 해 다시 만들기는 어드민만
 * - 기록이 이 정도는 있어야 장이 나뉜다(초안에서 확인: 2년, 60권 안팎)
 */
export const AUTOBIOGRAPHY_MIN_BOOKS = 60;
export const AUTOBIOGRAPHY_MIN_YEARS = 2;

export type AutobiographyGate =
  | { open: true }
  | {
      open: false;
      reason: 'not_admin' | 'not_enough_books' | 'not_enough_years';
    };

export const checkAutobiographyGate = ({
  isAdmin,
  facts,
}: {
  isAdmin: boolean;
  facts: Pick<AutobiographyFacts, 'totalCount' | 'years'> | null;
}): AutobiographyGate => {
  if (!isAdmin) return { open: false, reason: 'not_admin' };
  if (!facts || facts.totalCount < AUTOBIOGRAPHY_MIN_BOOKS) {
    return { open: false, reason: 'not_enough_books' };
  }
  if (facts.years.length < AUTOBIOGRAPHY_MIN_YEARS) {
    return { open: false, reason: 'not_enough_years' };
  }
  return { open: true };
};

export const AUTOBIOGRAPHY_GATE_MESSAGES: Record<
  Exclude<AutobiographyGate, { open: true }>['reason'],
  string
> = {
  not_admin: '독서 자서전은 아직 준비 중이에요.',
  not_enough_books: `독서 자서전은 날짜가 있는 완독 기록이 ${AUTOBIOGRAPHY_MIN_BOOKS}권 넘게 모이면 쓸 수 있어요.`,
  not_enough_years: `독서 자서전은 완독 기록이 ${AUTOBIOGRAPHY_MIN_YEARS}년 넘게 쌓이면 쓸 수 있어요.`,
};

/** KST 기준 올해 — 몇 년판인지(edition_year) */
export const currentEditionYear = (now = new Date()): number =>
  new Date(now.getTime() + 9 * 60 * 60 * 1000).getUTCFullYear();
