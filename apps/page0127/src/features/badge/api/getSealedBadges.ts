import { createAdminClient } from '@/shared/config/supabase/admin';

import { sealBadges } from '../model/sealedBadges';

import type { Badge, BadgeInput } from '../model/badges';
import type { Book } from '@/entities/book';

import 'server-only';

const PAGE_SIZE = 1000;

/** 배지 계산이 읽는 칸만 */
const BADGE_BOOK_COLUMNS =
  'id, user_id, isbn, title, author, category, status, read_count, start_date, completed_date, created_at, page_count, pub_date, rating, is_life_book, one_line_review, is_public';

/**
 * 방문자에게 보여 줄, 비공개 책으로 받은 배지.
 *
 * 비공개 책은 RLS 가 방문자에게 돌려주지 않아 service_role 로 읽는다.
 * 원본은 이 함수 밖으로 내보내지 않고 책 정보를 지운 배지만 돌려준다.
 * 실패하면 빈 배열 — 방문자는 공개 책으로 받은 배지만 본다.
 */
export const getSealedBadges = async (
  userId: string,
  publicBooks: Book[],
  readingGoal: BadgeInput['readingGoal']
): Promise<Badge[]> => {
  try {
    const admin = createAdminClient();
    const privateBooks: Book[] = [];

    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await admin
        .from('books')
        .select(BADGE_BOOK_COLUMNS)
        .eq('user_id', userId)
        .eq('is_public', false)
        .eq('status', 'completed')
        .order('id')
        .range(offset, offset + PAGE_SIZE - 1);

      if (error) throw error;
      privateBooks.push(...(data as unknown as Book[]));
      if (data.length < PAGE_SIZE) break;
    }

    return sealBadges({ publicBooks, privateBooks, readingGoal });
  } catch (error) {
    console.error('비공개 책 배지 계산 실패:', error);
    return [];
  }
};
