import { toKstDateKey } from '@/shared/lib/date';

import {
  getBookInfoId,
  getDailySentences,
  resolveSentenceTheme,
  sentenceBookHref,
} from '@/entities/daily-sentence';

import { RECENT_SENTENCE_DAYS } from './getTodaySentenceState';

import type { SupabaseClient } from '@supabase/supabase-js';

import 'server-only';

export const getCalendarSentence = async (
  supabase: SupabaseClient,
  memberId: string,
  now: Date
) => {
  const date = toKstDateKey(now);
  const month = date.slice(0, 7);
  const firstDay = `${month}-01`;
  const since = toKstDateKey(
    new Date(now.getTime() - RECENT_SENTENCE_DAYS * 86_400_000)
  );
  const draws = await getDailySentences(supabase, memberId, {
    from: firstDay < since ? firstDay : since,
    to: date,
  });
  const today = draws.find(({ draw_date }) => draw_date === date) ?? null;
  const todayBookHref = today
    ? sentenceBookHref(today, await getBookInfoId(supabase, today.isbn))
    : null;

  const drawDates = draws.map(({ draw_date }) => draw_date);
  const days = drawDates
    .filter((day) => day.startsWith(month))
    .map((day) => Number(day.slice(-2)));
  return {
    date,
    days,
    modal: {
      memberId,
      today,
      todayBookHref,
      drawDates: drawDates.filter((day) => day > since),
      libraryHref: null,
      theme: resolveSentenceTheme(date),
    },
  };
};

export type CalendarSentenceState = Awaited<
  ReturnType<typeof getCalendarSentence>
>;
