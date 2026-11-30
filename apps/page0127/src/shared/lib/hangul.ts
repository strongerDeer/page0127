/**
 * 한글 조사 고르기.
 *
 * 한글 음절은 U+AC00(가)부터 초성 19 × 중성 21 × 종성 28 순서로 놓여 있다.
 * 그래서 (코드 − 0xAC00) % 28 이 0 이면 받침이 없다. 예: 서(0xC11C) → 0, 원(0xC6D0) → 4
 */
const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;

/**
 * 마지막 글자의 받침 유무. 한글 음절이 아니면(영문·숫자·기호로 끝남) null —
 * "1984"는 "일구팔사"라 받침이 없지만 글자만 보고는 알 수 없다.
 * 끝의 닫는 괄호·따옴표·공백은 건너뛴다: "어린 왕자 (개정판)" → '판'
 */
export const hasFinalConsonant = (word: string): boolean | null => {
  const last = word.replace(/[\s)\]}」』"'’”]+$/u, '').at(-1);
  if (!last) return null;
  const code = last.charCodeAt(0);
  if (code < HANGUL_FIRST || code > HANGUL_LAST) return null;
  return (code - HANGUL_FIRST) % 28 !== 0;
};

/** 목적격 조사 '을/를'. 판단할 수 없으면 null — 부르는 쪽이 조사 없는 문장으로 바꾼다 */
export const objectParticle = (word: string): '을' | '를' | null => {
  const batchim = hasFinalConsonant(word);
  if (batchim === null) return null;
  return batchim ? '을' : '를';
};
