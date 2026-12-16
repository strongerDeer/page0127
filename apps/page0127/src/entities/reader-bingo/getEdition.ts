import { cache } from 'react';

import { createAdminClient } from '@/shared/config/supabase/admin';

import { type Edition, moments, momentsTitle } from './moments';

export const getEdition = cache(async function getEdition() {
  try {
    const { data, error } = await createAdminClient()
      .from('bingo_editions')
      .select('version,title,labels')
      .order('version', { ascending: false })
      .limit(1)
      .single();
    if (!error && data?.labels?.length === moments.length)
      return data as Pick<Edition, 'version' | 'title' | 'labels'>;
  } catch {
    /* Keep the public game playable during maintenance. */
  }
  console.error(
    '[bingo] 문항 조회 실패. 기본 판을 표시하고 집계를 건너뜁니다.'
  );
  return {
    version: 0,
    title: momentsTitle,
    labels: moments.map((m) => m.text),
  };
});
