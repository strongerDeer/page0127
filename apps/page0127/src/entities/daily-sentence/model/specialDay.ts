/**
 * 특별한 날 테마 — 오늘의 문장이 그날만 다른 옷을 입는다 (HJ 2026-12-01, 첫 테마 크리스마스)
 *
 * 날짜는 한국 시간 'YYYY-MM-DD' 키로 판단한다. 해마다 돌아오는 날이라 월-일만 적는다.
 * 새 테마(새해·한글날 …)는 아래 표에 한 줄 + SentenceBook.module.css 의 `[data-theme="…"]` 블록 하나를 더한다.
 *
 * 왜 화면(브라우저)이 아니라 서버가 판단하나
 * - /sentence 는 로그인 쿠키를 읽어 요청마다 서버에서 그린다 → 서버가 날짜로 테마를 정해 첫 HTML 에 싣는다.
 * - 브라우저 useEffect 에서 정하면 평소 화면이 먼저 보였다가 바뀌고(깜빡임),
 *   하이드레이션 뒤 큰 배경이 바뀌어 LCP 가 다시 밀린다(11/30 종이결 회귀와 같은 원인).
 */
export type SentenceTheme = 'christmas' | 'newyear';

type SpecialDay = {
  theme: SentenceTheme;
  /** 'MM-DD' — 한국 시간 */
  days: readonly string[];
};

const SPECIAL_DAYS: readonly SpecialDay[] = [
  {
    theme: 'christmas',
    days: ['12-20', '12-21', '12-22', '12-23', '12-24', '12-25'],
  },
  // 양력 1월 1일 — 띠(동물)는 음력 설부터라 여기엔 넣지 않는다(설날은 날짜가 해마다 달라 따로)
  { theme: 'newyear', days: ['01-01'] },
];

const THEMES: readonly SentenceTheme[] = SPECIAL_DAYS.map((d) => d.theme);

/** 'YYYY-MM-DD'(KST) → 그날의 테마. 평범한 날이면 null */
export const sentenceThemeFor = (dateKey: string): SentenceTheme | null => {
  const monthDay = dateKey.slice(5, 10);
  return SPECIAL_DAYS.find((d) => d.days.includes(monthDay))?.theme ?? null;
};

export const isSentenceTheme = (value: unknown): value is SentenceTheme =>
  typeof value === 'string' && (THEMES as readonly string[]).includes(value);

/**
 * 미리 보기 스위치(`?theme=christmas`)를 받을지 — 로컬·스테이징(프리뷰)에서만.
 * 운영에서 받으면 누구나 아무 날에 크리스마스 카드를 만들 수 있어서 날짜로만 정한다.
 */
export const canPreviewSentenceTheme = () =>
  process.env.VERCEL_ENV !== 'production';

/**
 * 오늘 화면의 테마 — 날짜가 우선, 날짜가 평범하면(그리고 미리 보기가 허용되면) 주소의 theme 값.
 */
export const resolveSentenceTheme = (
  dateKey: string,
  preview?: string | string[]
): SentenceTheme | null => {
  const byDate = sentenceThemeFor(dateKey);
  if (byDate) return byDate;
  const value = Array.isArray(preview) ? preview[0] : preview;
  return canPreviewSentenceTheme() && isSentenceTheme(value) ? value : null;
};
