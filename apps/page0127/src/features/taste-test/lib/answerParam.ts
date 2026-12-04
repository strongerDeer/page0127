import {
  scoreTasteTest,
  TASTE_QUESTIONS,
  type TasteAnswers,
  type TasteScore,
} from '@/entities/taste-test';

/**
 * 답을 결과 주소에 싣는 모양 — 문항마다 고른 보기 번호 한 자리(예: ?a=012301230101).
 *
 * 왜 주소에 싣나: 비로그인 결과는 DB 에 남기지 않는다(2026-12-03 HJ A안, 로그인 기록은 taste_test_results). 결과 화면은 서버가
 * 타입 글을 그리고(검색·공유 미리보기용), 꼬리표·고른 책 같은 "내 것"만 브라우저가 이 값으로 다시 계산한다.
 * 공유 버튼은 이 값을 빼고 /taste-test/{타입} 만 보낸다 — 받은 사람에게 내 답이 보이지 않게.
 */
export const encodeAnswers = (answers: TasteAnswers): string =>
  answers.map((a) => a ?? 0).join('');

/** 주소 값 → 답. 문항 수·보기 범위를 벗어나면 null(손으로 고친 주소) */
export const decodeAnswers = (value: string | null): number[] | null => {
  if (!value || value.length !== TASTE_QUESTIONS.length) return null;
  const answers = [...value].map(Number);
  const valid = answers.every(
    (a, i) =>
      Number.isInteger(a) && a >= 0 && a < TASTE_QUESTIONS[i].options.length
  );
  return valid ? answers : null;
};

/** 주소의 답이 이 결과 타입과 맞을 때만 내 결과로 본다 — 다른 타입 주소에 답만 붙여 온 경우는 버린다 */
export const readPersonalResult = (
  value: string | null,
  slug: string
): TasteScore | null => {
  const answers = decodeAnswers(value);
  if (!answers) return null;
  const score = scoreTasteTest(answers);
  if (score?.slug === slug) return score;
  // 12/4 이전 규칙으로 저장·공유된 주소 — 그때 받은 타입 그대로 내 결과로 연다
  const legacy = scoreTasteTest(answers, undefined, 'v1');
  return legacy?.slug === slug ? legacy : null;
};

/** ?from= 들어온 문 — 짧은 영문 소문자·밑줄만 GA 에 싣는다 */
export const sanitizeEntry = (value: string | null | undefined): string =>
  value && /^[a-z_]{1,40}$/.test(value) ? value : 'direct';

/** 가입 뒤 돌아와 결과를 기록에 담으라는 표시(?claim=1) — ClaimTasteTestResult 가 읽고 주소에서 지운다 */
export const CLAIM_PARAM = 'claim';

/**
 * 결과 화면 "내 책장 만들기" → 로그인(가입) → (새 사용자면 온보딩) → 방금 본 내 결과로 돌아오는 주소 (HJ 12/4 B안).
 *
 * 왜 결과로 돌아오나: 비로그인 결과는 DB 에 없다(주소 ?a= 뿐). 가입 직후 같은 결과 화면에서 저장해야
 * 서재 테스트 칩·지난 결과로 이어진다. 로그인 → 온보딩 → next 로 이어지는 길은 toPostLoginPath 가 이미 지킨다.
 */
export const toTasteJoinPath = (slug: string, answerParam: string): string =>
  `/login?redirect=${encodeURIComponent(
    `/taste-test/${slug}?a=${answerParam}&${CLAIM_PARAM}=1`
  )}`;
