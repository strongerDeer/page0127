import { cache } from 'react';

import { createAnonClient } from '@/shared/config/supabase/anon';

import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';

/**
 * 이 책이 공식 서재(/page0127)에 공개로 꽂혀 있는지 — 책 이야기 글 끝 "이 책은 공식 서재에"(2026-12-05 HJ C안).
 *
 * 글은 global_books(카탈로그)를, 서재는 books(사람별 기록)를 가리켜서 ISBN 으로 잇는다.
 * 쿠키 없는 익명 클라이언트 — 이 페이지는 ISR 정적 페이지라 로그인을 읽으면 매 요청 렌더로 바뀐다.
 * 익명이라 RLS 가 공개 책만 준다(+ is_public 으로 한 번 더 좁힌다).
 * 못 찾거나 실패하면 null: 그 줄만 빠지고 글은 그대로.
 *
 * @returns 서재 책 상세 주소(/page0127/{books.id}) 또는 null
 */
export const getOfficialShelfBookHref = cache(
  async (isbn: string | null | undefined): Promise<string | null> => {
    if (!isbn) return null;
    try {
      const supabase = createAnonClient();
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', OFFICIAL_USERNAME)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) return null;

      const { data: book, error } = await supabase
        .from('books')
        .select('id')
        .eq('user_id', profile.id)
        .eq('isbn', isbn)
        .eq('is_public', true)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return book ? `/${OFFICIAL_USERNAME}/${book.id}` : null;
    } catch (error) {
      console.warn(
        `[blog] 공식 서재 책 조회 실패 (isbn=${isbn}): ${error instanceof Error ? error.message : String(error)}`
      );
      return null;
    }
  }
);
