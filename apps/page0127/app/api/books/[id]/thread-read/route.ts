import { NextRequest } from 'next/server';

import { getCurrentUser, getSupabaseClient } from '../../../_helpers/auth';
import {
  errorResponse,
  notFoundResponse,
  successResponse,
} from '../../../_helpers/response';

type Params = {
  params: Promise<{ id: string }>;
};

/**
 * POST /api/books/[id]/thread-read
 * 이 책 스레드를 지금 읽었다고 기록한다 (새 댓글 배지의 기준선)
 *
 * 학습 포인트:
 * - upsert: 행이 없으면 넣고 있으면 갱신한다. PK(user_id, book_id)가 충돌 기준이다.
 * - 미로그인은 조용히 200으로 넘긴다. 배지는 로그인 사용자에게만 의미가 있고,
 *   읽기만 하러 온 사람에게 401 을 띄울 이유가 없다.
 */
export async function POST(_request: NextRequest, { params }: Params) {
  try {
    const supabase = await getSupabaseClient();
    const { id } = await params;
    const { data: book, error: bookError } = await supabase
      .from('books')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (bookError) return errorResponse('책 조회에 실패했어요.');
    if (!book) return notFoundResponse('책');

    const { user } = await getCurrentUser();

    if (!user) return successResponse({ message: '기록하지 않았어요.' });

    const { error } = await supabase.from('book_thread_reads').upsert(
      {
        book_id: id,
        user_id: user.id,
        last_read_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,book_id' }
    );

    // 조회가 끝난 뒤 책이 삭제돼도 열람 기록 요청은 404로 처리한다.
    if (
      error?.code === '23503' &&
      error.message.includes('"book_thread_reads_book_id_fkey"')
    ) {
      return notFoundResponse('책');
    }
    if (error) return errorResponse(error.message);

    return successResponse({ message: '열람 시각을 기록했어요.' });
  } catch (error) {
    console.error('스레드 열람 기록 예외:', error);
    return errorResponse('열람 기록에 실패했어요.');
  }
}
