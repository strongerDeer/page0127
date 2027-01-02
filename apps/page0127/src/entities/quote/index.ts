// entities/quote public API — 책 문장 기록("내가 모은 문장")
// 외부 슬라이스/레이어는 항상 '@/entities/quote'를 통해 import 한다

export { getBookQuotes } from './api/getBookQuotes';
export { getRandomQuote } from './api/getRandomQuote';
export { getShelfQuotes } from './api/getShelfQuotes';
export {
  countQuoteChars,
  normalizeQuoteText,
  parseQuoteInput,
  QUOTE_MAX_LENGTH,
  QUOTE_MAX_PAGE,
  type QuoteInput,
  type QuoteInputResult,
} from './model/quoteInput';
export {
  groupQuotesByBook,
  type QuoteShelfBook,
  type QuoteShelfGroup,
} from './model/quoteShelf';
export type { SentenceMonthCounts } from './model/sentenceMonthCounts';
export {
  mergeWithPrevious,
  type PastedQuote,
  splitPastedQuotes,
  splitQuoteAt,
} from './model/splitPastedQuotes';
export type { BookQuote, RandomQuote } from './model/types';
