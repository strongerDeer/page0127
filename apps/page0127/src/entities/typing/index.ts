// entities/typing public API — 온라인 필사(타자로 따라 쓰기)
// 작품 본문 목록(content/works)은 서버 전용이라 여기서 내보내지 않는다 — '@/entities/typing/content/works' 로 직접 import
export {
  CHRISTMAS_CAROL_BOOK,
  CHRISTMAS_CAROL_FAQ,
  CHRISTMAS_CAROL_SUMMARY,
} from './content/christmasCarolIntro';
export {
  LITTLE_PRINCE_CHAPTERS,
  LITTLE_PRINCE_FAMOUS,
  LITTLE_PRINCE_TOTAL_CHAPTERS,
  LITTLE_PRINCE_WORK,
} from './content/littlePrince';
export {
  LITTLE_PRINCE_BOOK,
  LITTLE_PRINCE_FACTS,
  LITTLE_PRINCE_FAQ,
  LITTLE_PRINCE_INTRO,
  LITTLE_PRINCE_ISBN,
  LITTLE_PRINCE_STORE_URL,
  LITTLE_PRINCE_SUMMARY,
} from './content/littlePrinceIntro';
export type { TypingProgress } from './model/pages';
export {
  chapterPagesOf,
  computeProgress,
  firstUnwrittenIndex,
  splitLines,
  splitLinesToFit,
} from './model/pages';
export {
  accuracyOf,
  judgeTyping,
  strokesOf,
  strokesPerMinute,
} from './model/strokes';
export type {
  TypingBoard,
  TypingBookInfo,
  TypingPictureKey,
  TypingRankRow,
  TypingRecord,
} from './model/types';
export type {
  TypingArt,
  TypingChapterInfo,
  TypingFace,
  TypingLang,
  TypingSheet,
  TypingTheme,
  TypingWork,
  TypingWorkId,
} from './model/work';
export { isTypingWorkId, TYPING_WORK_IDS } from './model/work';
