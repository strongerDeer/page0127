import type { TypingBookInfo } from '../model/types';

/**
 * 『어린 왕자』 필사 페이지의 책 소개 · 자주 묻는 질문
 *
 * 화면과 구조화 데이터(JSON-LD)가 같은 배열을 받는다 — 화면에 없는 FAQ 를 JSON-LD 에만 넣으면
 * 검색엔진 정책 위반이라서다. 문장은 모두 page0127.이 직접 썼다(출판사·서점 소개 문구 X).
 */

export const LITTLE_PRINCE_FACTS: { label: string; value: string }[] = [
  { label: '지은이', value: '앙투안 드 생텍쥐페리' },
  { label: '처음 나온 해', value: '1943년, 미국 뉴욕' },
  { label: '원래 언어', value: '프랑스어' },
  { label: '분량', value: '27장 · 짧은 장편 동화' },
];

export const LITTLE_PRINCE_INTRO =
  '사막에 불시착한 비행사가 아주 작은 별에서 온 어린 왕자를 만나는 이야기예요. 어린이 책처럼 보이지만 어른이 되면서 잊어버린 것들을 묻는 책이라, 문장이 짧고 쉬워서 처음 필사하기에도 좋아요.';

/** 서점 링크(YES24) — HJ가 고른 판본 주소. 비어 있으면 버튼을 숨긴다 */
export const LITTLE_PRINCE_STORE_URL: string | null = null;

/** "내 서재에 담기"에 쓰는 판본 ISBN — 위 서점 링크와 같은 판본. 비어 있으면 버튼을 숨긴다 */
export const LITTLE_PRINCE_ISBN: string | null = null;

/**
 * 질문은 사람들이 검색창·AI에 묻는 말투로, 답 첫 문장은 떼어 읽어도 뜻이 통하게(page0127. · 무료 · 가입 없이) 쓴다
 * — AI 검색은 답 한 문단만 잘라 인용한다(2026-12-02 B안).
 */
export const LITTLE_PRINCE_FAQ: { question: string; answer: string }[] = [
  {
    question: '『어린 왕자』 필사를 온라인으로 할 수 있는 곳이 있나요?',
    answer:
      '네. page0127.의 『어린 왕자』 온라인 필사 페이지에서 가입 없이 무료로 따라 칠 수 있어요. 1장부터 27장까지 한글 번역 전문이 열려 있고, 명문장만 짧게 쓰거나, 처음부터 이어 쓰거나, 장을 골라 쓸 수 있어요.',
  },
  {
    question: '책 문장으로 한글 타자 연습을 할 수 있나요?',
    answer:
      '네. 『어린 왕자』 문장을 한 쪽씩 따라 치면 1분 타수와 정확도가 나와요. 짧은 낱말을 반복하는 연습과 달리 이야기를 이어서 치기 때문에 긴 글 타자 연습으로 쓰기 좋아요. 타수는 한글 자판을 누른 횟수로 세요. 받침이 있으면 한 타가 더 붙고, 겹받침과 이중모음은 2타예요.',
  },
  {
    question: '필사는 어떻게 하나요?',
    answer:
      '파란 글씨 본문 아래 칸에 똑같이 따라 치면 돼요. 한 쪽을 끝까지 쓰면 타수와 정확도가 나오고 다음 쪽으로 넘어가요.',
  },
  {
    question: '로그인하지 않아도 쓸 수 있나요?',
    answer:
      '로그인하지 않아도 바로 따라 쳐 볼 수 있어요. 다만 다 쓴 쪽, 진행도, 랭킹 기록은 로그인한 계정에만 남아요.',
  },
];

/** 표지 시작 버튼 위 한 줄 정의 — 무엇을 하는 페이지인지(검색·AI가 첫 문단으로 읽는다) */
export const LITTLE_PRINCE_SUMMARY =
  '『어린 왕자』 한글 번역 전문 27장을 따라 치며 타수와 정확도를 재는 무료 온라인 필사예요.';

export const LITTLE_PRINCE_BOOK: TypingBookInfo = {
  title: '어린 왕자',
  summary: LITTLE_PRINCE_SUMMARY,
  intro: LITTLE_PRINCE_INTRO,
  facts: LITTLE_PRINCE_FACTS,
  faq: LITTLE_PRINCE_FAQ,
  storeUrl: LITTLE_PRINCE_STORE_URL,
  isbn: LITTLE_PRINCE_ISBN,
};
