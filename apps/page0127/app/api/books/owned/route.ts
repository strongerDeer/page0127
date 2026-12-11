import { NextRequest } from 'next/server';

import {
  buildOwnedFilter,
  toOwnedKeySet,
} from '@/entities/book/model/ownedKeys';

import { getCurrentUser, getSupabaseClient } from '../../_helpers/auth';
import { errorResponse, successResponse } from '../../_helpers/response';

/** 검색 한 쪽(10권)보다 넉넉하게, 그래도 조건 문자열이 무한히 길어지지 않게 */
const MAX_BOOKS = 50;

/**
 * POST /api/books/owned
 * 검색 결과 중 이미 내 서재에 있는 책의 isbn·상품번호를 돌려준다.
 * 목록에 "서재에 있음"을 표시하는 데만 쓴다 — 재독일 수 있어 담기를 막지는 않는다.
 *
 * 서재 전체를 내려받지 않고 지금 보이는 책만 묻는 이유: 서재가 1000권을 넘으면
 * Supabase 기본 행 제한에 걸리고, 매 검색마다 큰 응답을 받게 된다.
 */
export async function POST(request: NextRequest) {
  try {
    const { user, error: authError } = await getCurrentUser();
    if (authError) return authError;

    const body = (await request.json().catch(() => null)) as {
      books?: unknown;
    } | null;
    const books = Array.isArray(body?.books)
      ? body.books
          .filter(
            (b): b is { isbn: string; providerItemId?: string | null } =>
              !!b && typeof b === 'object' && typeof b.isbn === 'string'
          )
          .slice(0, MAX_BOOKS)
          .map((b) => ({
            isbn: b.isbn,
            providerItemId:
              typeof b.providerItemId === 'string' ? b.providerItemId : null,
          }))
      : [];

    const filter = buildOwnedFilter(books);
    if (!filter) return successResponse({ owned: [] });

    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from('books')
      .select('isbn, provider_item_id')
      .eq('user_id', user!.id)
      .or(filter);
    if (error) return errorResponse('서재 확인에 실패했어요.', 500);

    return successResponse({ owned: [...toOwnedKeySet(data)] });
  } catch {
    return errorResponse('서재 확인에 실패했어요.', 500);
  }
}
