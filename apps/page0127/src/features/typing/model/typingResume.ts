import { withAuthEntry } from '@/shared/lib/attribution/authEntry';

import { firstUnwrittenIndex } from '@/entities/typing/model/pages';

import type { TypingWork } from '@/entities/typing';

export type TypingMode = 'full' | 'chapter' | 'famous';
export type TypingResume = { mode: TypingMode; index: number };

export const readTypingResume = (
  work: TypingWork,
  mode: string | string[] | undefined,
  pageKey: string | string[] | undefined,
  doneKeys: string[] = []
): TypingResume | null => {
  if (mode === 'continue' && pageKey === undefined)
    return {
      mode: 'full',
      index: firstUnwrittenIndex(work, new Set(doneKeys)),
    };
  if (mode !== 'full' && mode !== 'chapter' && mode !== 'famous') return null;
  const sheets = mode === 'famous' ? work.famousSheets : work.fullSheets;
  const index = sheets.findIndex((sheet) => sheet.key === pageKey);
  return index < 0 ? null : { mode, index };
};

export const typingResumeLoginHref = (
  work: Pick<TypingWork, 'sharePath' | 'fullSheets' | 'famousSheets'>,
  mode: TypingMode,
  index: number
) => {
  const sheets = mode === 'famous' ? work.famousSheets : work.fullSheets;
  return resumeHref(work.sharePath, mode, sheets[index].key);
};

export const resumeHref = (
  path: string,
  mode: TypingMode | 'continue',
  key?: string
) => {
  const next = new URL(path, 'https://internal.invalid');
  next.searchParams.set('resume', mode);
  if (key) next.searchParams.set('sheet', key);
  return withAuthEntry(
    `/login?next=${encodeURIComponent(next.pathname + next.search + '#typing-start')}`,
    'typing_progress_login'
  );
};
