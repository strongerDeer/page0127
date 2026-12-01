import type { TypingWork } from './work';

/**
 * 필사 진행도·쪽 고르기 — 작품(TypingWork)을 받아 계산한다(2026-12-01 여러 작품).
 * 쪽 목록·이름표 만들기는 ./work.ts(buildTypingWork), 작품 목록은 content/works.ts.
 */

export type TypingProgress = {
  /** 전체 필사 % (어림) */
  percent: number;
  doneChars: number;
  /** 장별 상태 — 'full' 다 씀, 'half' 쓰는 중, 'none' 안 씀, 'locked' 번역 전 */
  chapters: ('full' | 'half' | 'none' | 'locked')[];
  /** 장별 다 쓴 쪽 수 / 전체 쪽 수 — 번역 전 장은 total 0 (HJ 2026-11-26 "한 쪽만 쳐서 다 쓴 건지 모르잖아") */
  chapterPages: { done: number; total: number }[];
  doneChapters: number;
};

type WorkSheets = Pick<TypingWork, 'fullSheets'>;

/** 한 장의 다 쓴 쪽 / 전체 쪽 */
export const chapterPagesOf = (
  work: WorkSheets,
  chapterNo: number,
  doneKeys: ReadonlySet<string>
): { done: number; total: number } => {
  const sheets = work.fullSheets.filter((s) => s.chapter === chapterNo);
  return {
    done: sheets.filter((s) => doneKeys.has(s.key)).length,
    total: sheets.length,
  };
};

/** 다 쓴 쪽 열쇠들로 진행도를 낸다 */
export const computeProgress = (
  work: Pick<TypingWork, 'fullSheets' | 'chapters' | 'totalChars'>,
  doneKeys: ReadonlySet<string>
): TypingProgress => {
  const doneChars = work.fullSheets
    .filter((s) => doneKeys.has(s.key))
    .reduce((sum, s) => sum + s.text.length, 0);
  // 묶은 뒤의 쪽(fullSheets) 기준으로 센다
  const chapterPages = work.chapters.map((c) =>
    chapterPagesOf(work, c.no, doneKeys)
  );
  const chapters = chapterPages.map(({ done, total }) => {
    if (total === 0) return 'locked' as const;
    if (done === total) return 'full' as const;
    return done > 0 ? ('half' as const) : ('none' as const);
  });
  return {
    percent: Math.min(
      100,
      Math.floor((doneChars / Math.max(1, work.totalChars)) * 100)
    ),
    doneChars,
    chapters,
    chapterPages,
    doneChapters: chapters.filter((c) => c === 'full').length,
  };
};

/** 전문 이어 쓰기 — 아직 안 쓴 첫 쪽(다 썼으면 처음) */
export const firstUnwrittenIndex = (
  work: WorkSheets,
  doneKeys: ReadonlySet<string>,
  from = 0
): number => {
  const sheets = work.fullSheets;
  const i = sheets.findIndex((s, idx) => idx >= from && !doneKeys.has(s.key));
  if (i >= 0) return i;
  const fromStart = sheets.findIndex((s) => !doneKeys.has(s.key));
  return fromStart >= 0 ? fromStart : 0;
};

/**
 * 원문을 화면 줄로 나눈다 — 옛 타자 프로그램처럼 "원문 한 줄 / 내가 친 한 줄" 쌍으로 보여 주려고.
 * 띄어쓰기에서 끊고, 한 단어가 너무 길면 그 자리에서 자른다.
 */
export const splitLines = (
  text: string,
  perLine: number
): { start: number; end: number }[] => {
  const lines: { start: number; end: number }[] = [];
  let i = 0;
  while (i < text.length) {
    let end = Math.min(i + perLine, text.length);
    if (end < text.length) {
      const space = text.lastIndexOf(' ', end);
      if (space > i) end = space + 1;
    }
    lines.push({ start: i, end });
    i = end;
  }
  return lines;
};

/**
 * 실제 글자 폭으로 줄을 나눈다 — fits(줄) 이 true 인 동안 낱말 단위로 늘린다.
 * 띄어쓰기에서 끊고, 공백은 앞 줄 끝에 붙인다(splitLines 와 같은 모양). 한 낱말이 한 줄보다 길면 글자 단위로 자른다.
 */
export const splitLinesToFit = (
  text: string,
  fits: (line: string) => boolean
): { start: number; end: number }[] => {
  const lines: { start: number; end: number }[] = [];
  let i = 0;
  while (i < text.length) {
    let end = i;
    // 낱말(공백 포함) 단위로 붙여 본다
    while (end < text.length) {
      const space = text.indexOf(' ', end);
      const next = space === -1 ? text.length : space + 1;
      // 줄 끝 공백은 폭에 넣지 않는다
      if (!fits(text.slice(i, next).trimEnd())) break;
      end = next;
    }
    if (end === i) {
      // 낱말 하나가 너무 길다 → 들어가는 만큼만 글자로 자른다
      end = i + 1;
      while (end < text.length && fits(text.slice(i, end + 1))) end++;
    }
    lines.push({ start: i, end });
    i = end;
  }
  return lines;
};
