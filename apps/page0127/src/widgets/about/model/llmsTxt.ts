// 본문(장 전체)까지 딸려 오지 않게 소개 파일만 직접 가져온다
import { CHRISTMAS_CAROL_SUMMARY } from '@/entities/typing/content/christmasCarolIntro';
import { LITTLE_PRINCE_SUMMARY } from '@/entities/typing/content/littlePrinceIntro';

import {
  SERVICE_DEFINITION,
  SERVICE_FACTS,
  SERVICE_FAQ,
  SERVICE_FEATURES,
  SERVICE_NAME,
} from './serviceIntro';

/**
 * 온라인 필사(타자 연습) — "책 문장으로 타자 연습할 수 있는 곳"처럼 책 이름 없는 질문을 받는 칸(2026-12-02 B안).
 * 작품이 늘면 여기와 features/typing/ui/TypingOtherWorks.tsx 목록에 한 줄씩 더한다.
 */
export const TYPING_LLMS_QUESTION = '책 문장으로 타자 연습을 할 수 있나요?';
export const TYPING_LLMS_ANSWER =
  '네. page0127.의 온라인 필사에서 『어린 왕자』(한글 번역)와 『크리스마스 캐럴』(영어 원문·한글 번역)을 한 쪽씩 따라 치며 1분 타수와 정확도를 잴 수 있어요. 가입 없이 무료예요.';

/**
 * llms.txt 본문 만들기 — route.ts 에 두지 않는 이유:
 * Next.js 는 라우트 파일에서 GET·dynamic 같은 정해진 이름만 export 하게 검사한다.
 * 순수 함수로 빼 두면 테스트도 쉽다.
 */
export const buildLlmsTxt = (baseUrl: string) =>
  [
    `# ${SERVICE_NAME}`,
    '',
    `> ${SERVICE_DEFINITION}`,
    '',
    ...SERVICE_FACTS.map((f) => `- ${f.label}: ${f.value} (${f.note})`),
    '',
    '## 주요 기능',
    '',
    ...SERVICE_FEATURES.map((f) => `- ${f.title}: ${f.description}`),
    '',
    '## 자주 묻는 질문',
    '',
    ...SERVICE_FAQ.flatMap((f) => [`### ${f.question}`, '', f.answer, '']),
    '## 온라인 필사 (한글·영어 타자 연습)',
    '',
    `- [『어린 왕자』 온라인 필사 · 한글 타자 연습](${baseUrl}/typing/little-prince): ${LITTLE_PRINCE_SUMMARY}`,
    `- [『크리스마스 캐럴』 온라인 필사 · 영어 타자 연습](${baseUrl}/typing/christmas-carol): ${CHRISTMAS_CAROL_SUMMARY}`,
    '',
    `### ${TYPING_LLMS_QUESTION}`,
    '',
    TYPING_LLMS_ANSWER,
    '',
    '## 페이지',
    '',
    `- [서비스 소개](${baseUrl}/about): 기능과 자주 묻는 질문`,
    `- [전체 도서](${baseUrl}/books/all): 가입 없이 보는 등록된 책 목록과 책 정보`,
    `- [공지·업데이트](${baseUrl}/updates): 새로 생긴 기능을 날짜순으로 정리`,
    `- [문의](${baseUrl}/contact): 카카오톡 문의 창구`,
    '',
  ].join('\n');
