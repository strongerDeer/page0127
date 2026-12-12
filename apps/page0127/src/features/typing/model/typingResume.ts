import type { TypingWork } from '@/entities/typing';

export type TypingMode = 'full' | 'chapter' | 'famous';
export type TypingResume = { mode: TypingMode; index: number };

export const readTypingResume = (
  work: TypingWork,
  mode: string | string[] | undefined,
  pageKey: string | string[] | undefined
): TypingResume | null => {
  if (mode !== 'full' && mode !== 'chapter' && mode !== 'famous') return null;
  const sheets = mode === 'famous' ? work.famousSheets : work.fullSheets;
  const index = sheets.findIndex((sheet) => sheet.key === pageKey);
  return index < 0 ? null : { mode, index };
};

export const typingResumeLoginHref = (
  work: TypingWork,
  mode: TypingMode,
  index: number
) => {
  const sheets = mode === 'famous' ? work.famousSheets : work.fullSheets;
  const params = new URLSearchParams({
    resume: mode,
    sheet: sheets[index].key,
  });
  const next = `${work.sharePath}?${params}#typing-start`;
  return `/login?next=${encodeURIComponent(next)}`;
};
