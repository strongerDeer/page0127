import { cache } from 'react';

import { createAnonClient } from '@/shared/config/supabase/anon';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';

import { withPersonalMemo } from '@/entities/book/api/bookMemo';
import { getProfileByUsername } from '@/entities/profile/api/getProfileByUsername';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 익명 방문자는 프로필을 기다리지 않고 공개 기록만 읽는다. 아래에서 주소의 주인과
// 대조하기 전까지는 메타데이터나 표지 미리 받기에 쓰지 않는다.
const loadViewer = async (bookId: string) => {
  const currentUser = await getCurrentUser();
  if (currentUser) return { currentUser, row: null };
  const { data, error } = await createAnonClient()
    .from('books')
    .select('*')
    .eq('id', bookId)
    .eq('is_public', true)
    .maybeSingle();
  if (error) console.error('공개 책 기록 조회 실패', error.message);
  return { currentUser, row: error ? null : data };
};

// 본문과 메타데이터는 한 요청에서만 이 결과를 공유한다. 회원의 메모는 여기서 읽지 않는다.
export const getBookDetailContext = cache(
  async (username: string, bookId: string) => {
    if (!uuid.test(bookId)) return null;
    const [profile, { currentUser, row }] = await Promise.all([
      getProfileByUsername(username),
      loadViewer(bookId),
    ]);
    if (!profile) return null;
    if (currentUser) return { profile, currentUser, guestBook: null };
    if (!row?.is_public || row.user_id !== profile.id) return null;
    return { profile, currentUser: null, guestBook: withPersonalMemo(row) };
  }
);
