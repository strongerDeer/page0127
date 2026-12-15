import { getBookProvider } from '@/shared/api/book-provider';
import { fetchAll } from '@/shared/api/fetchAll';
import { createAdminClient } from '@/shared/config/supabase/admin';
import {
  DEMO_READ_ONLY_MESSAGE,
  isDemoUser,
} from '@/shared/lib/demo/demoAccount';
import { isValidIsbn13 } from '@/shared/lib/isbn';

import { getCurrentUser } from '../../_helpers/auth';
import { errorResponse, successResponse } from '../../_helpers/response';

import type { MyMapRequest } from '@/entities/story/model/mapRequest';

export async function GET() {
  const { user, error: authError } = await getCurrentUser();
  if (authError) return authError;
  const client = createAdminClient();
  const requests = await fetchAll<MyMapRequest>(
    (from, to) =>
      client
        .from('story_map_request_status')
        .select('isbn,title,author,publisher,created_at,status,slug')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .order('isbn')
        .range(from, to),
    'my-map-requests'
  );
  if (!requests) return errorResponse('신청 목록을 불러오지 못했어요.');
  const response = successResponse(requests);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function POST(request: Request) {
  const { user, error: authError } = await getCurrentUser();
  if (authError) return authError;
  if (isDemoUser(user)) return errorResponse(DEMO_READ_ONLY_MESSAGE, 403);
  const body = await request.json().catch(() => null);
  const isbn = typeof body?.isbn === 'string' ? body.isbn.trim() : '';
  if (!isValidIsbn13(isbn))
    return errorResponse('검색 결과에서 책을 선택해 주세요.', 400);

  // 브라우저에서 보낸 제목·저자·신청자 정보는 사용하지 않는다.
  try {
    const book = await getBookProvider().getByIsbn(isbn);
    if (!book?.title || book.isbn !== isbn) {
      return errorResponse(
        '선택한 책을 찾지 못했어요. 다시 검색해 주세요.',
        404
      );
    }
    const { error } = await createAdminClient()
      .from('story_map_requests')
      .insert({
        user_id: user.id,
        isbn,
        title: book.title,
        author: book.author,
        publisher: book.publisher,
      });
    if (error?.message === 'map_already_published') {
      return errorResponse(
        '이미 공개된 인물관계도예요. 새로고침 후 목록에서 확인해 주세요.',
        409
      );
    }
    if (error?.code === '23505') return successResponse({ duplicate: true });
    if (error)
      return errorResponse(
        '신청을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
      );
    return successResponse({ duplicate: false }, 201);
  } catch {
    return errorResponse(
      '책 정보를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',
      503
    );
  }
}
