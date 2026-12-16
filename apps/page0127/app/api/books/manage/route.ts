import { toKstDateKey } from '@/shared/lib/date';
import { applyTokenSearch } from '@/shared/lib/tokenSearch';

import { getNumberedBookReadings } from '@/entities/book/api/getBookReadings';

import { getCurrentUser, getSupabaseClient } from '../../_helpers/auth';
import { errorResponse, successResponse } from '../../_helpers/response';

/** Owner-only, paginated records: never merge rereads or return private memos. */
export async function GET(request: Request) {
  const { user, error: authError } = await getCurrentUser();
  if (authError) return authError;
  const params = new URL(request.url).searchParams;
  const page = Number(params.get('page') ?? 0);
  const status = params.get('status') ?? 'all';
  const visibility = params.get('visibility') ?? 'all';
  const year = params.get('year') ?? '';
  const search = (params.get('search') ?? '').trim();
  if (
    !Number.isInteger(page) ||
    page < 0 ||
    page > 100000 ||
    !['all', 'reading', 'completed', 'want_to_read'].includes(status) ||
    !['all', 'public', 'private'].includes(visibility) ||
    (year && !/^[1-9]\d{3}$/.test(year)) ||
    search.length > 200
  )
    return errorResponse('검색 조건을 확인해주세요.', 400);
  const supabase = await getSupabaseClient();
  let query = supabase
    .from('books')
    .select(
      'id,isbn,title,author,status,is_public,created_at,completed_date,completed_year',
      { count: 'exact' }
    )
    .eq('user_id', user.id);
  if (status !== 'all') query = query.eq('status', status);
  if (visibility !== 'all')
    query = query.eq('is_public', visibility === 'public');
  if (year)
    query = query
      .gte('created_at', `${year}-01-01T00:00:00+09:00`)
      .lt('created_at', `${Number(year) + 1}-01-01T00:00:00+09:00`);
  // 검색어의 단어가 모두 (제목이나 저자에) 들어간 책
  query = applyTokenSearch(query, search, ['title', 'author']);
  // 등록 연도 셀렉트에 쓸 범위: 가장 오래된 기록의 연도 ~ 올해 (KST)
  const [{ data, count, error }, oldest] = await Promise.all([
    query
      .order('created_at', { ascending: false })
      .order('id')
      .range(page * 50, page * 50 + 49),
    supabase
      .from('books')
      .select('created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);
  if (error) return errorResponse('서재 기록을 불러오지 못했어요.');
  const thisYear = Number(toKstDateKey(new Date()).slice(0, 4));
  const firstYear = oldest.data
    ? Number(toKstDateKey(new Date(oldest.data.created_at)).slice(0, 4))
    : thisYear;
  const years = Array.from(
    { length: Math.max(thisYear - firstYear, 0) + 1 },
    (_, index) => thisYear - index
  );
  const records = data ?? [];
  const isbns = [...new Set(records.map(({ isbn }) => isbn).filter(Boolean))];
  try {
    // 검색, 필터, 페이지에 포함되지 않은 같은 판본의 기록도 순번에 반영한다.
    const readings = await getNumberedBookReadings(
      supabase,
      user.id,
      isbns,
      true
    );
    const numberById = new Map(
      readings.map(({ id, reading_number }) => [id, reading_number])
    );
    return successResponse({
      records: records.map(({ isbn: _isbn, ...record }) => ({
        ...record,
        read_count: numberById.get(record.id) ?? 1,
      })),
      total: count ?? 0,
      years,
    });
  } catch (error) {
    console.error('회독 기록 조회 실패:', error);
    return errorResponse('서재 기록을 불러오지 못했어요.');
  }
}
