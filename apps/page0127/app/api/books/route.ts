import { NextRequest } from 'next/server';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { revalidateBookInfoPages } from '@/shared/lib/cache/revalidateBookInfoPages';
import { isValidIsbn13 } from '@/shared/lib/isbn';
import { quotePostgrestValue } from '@/shared/lib/postgrestFilter';

import {
  ensureProviderCatalog,
  tryProviderCatalog,
} from '@/entities/book/api/ensureProviderCatalog';

import { validateManualBook } from '@/features/book-review/model/review';

import { createActivity } from '../_helpers/activity';
import { getCurrentUser, getSupabaseClient } from '../_helpers/auth';
import { errorResponse, successResponse } from '../_helpers/response';
import {
  hasLifeBookReading,
  syncLifeBookAcrossReadings,
} from '../_helpers/syncLifeBookAcrossReadings';

/**
 * GET /api/books
 * 책 목록 조회 (쿼리 파라미터로 필터링 가능)
 *
 * 학습 포인트:
 * - 공통 헬퍼로 깔끔한 코드
 * - Query Parameter 처리
 * - Supabase 조건부 쿼리
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await getSupabaseClient();
    const user = await getCurrentUser();
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status');
    const isbn = searchParams.get('isbn');
    const providerItemId = searchParams.get('providerItemId');
    // 직접 등록 중복 확인용 — 지금은 'manual' 만 받는다
    const source = searchParams.get('source') === 'manual' ? 'manual' : null;
    const sortBy = searchParams.get('sortBy') || 'created_at';
    const order = searchParams.get('order') || 'desc';

    // Supabase 쿼리 빌더
    let query = supabase.from('books').select('*');

    // 로그인한 사용자의 책만 조회
    if (user.user) {
      query = query.eq('user_id', user.user.id);
    }

    // 중복 등록 체크용 필터.
    //
    // ⚠️ isbn 만 보면 안 된다. `books.isbn` 은 ISBN13 이 아닐 수 있다 — 알라딘 시절
    // 응답의 `isbn` 을 그대로 저장해 와서 ISBN10 과 K코드가 섞여 있다. 그래서
    // K코드로 담아 둔 책을 검색으로 다시 담으면(공급자는 ISBN13 을 준다) isbn 이
    // 달라 "이미 등록한 책" 경고가 뜨지 않고 **쌍둥이 행**이 생긴다.
    // 2026-09-29 운영에서 실제로 3권이 그렇게 갈라져 있었다.
    //
    // 상품번호가 같으면 같은 상품이므로, 둘 중 하나라도 맞으면 기존 책으로 본다.
    if (isbn && providerItemId) {
      // .or() 는 문자열을 그대로 넘기므로 값을 감싸야 쉼표·괄호로 조건을 덧붙일 수 없다
      query = query.or(
        `isbn.eq.${quotePostgrestValue(isbn)},provider_item_id.eq.${quotePostgrestValue(providerItemId)}`
      );
    } else if (isbn) {
      query = query.eq('isbn', isbn);
    } else if (providerItemId) {
      query = query.eq('provider_item_id', providerItemId);
    }

    if (source) {
      query = query.eq('source', source);
    }

    // 상태별 필터링 (선택적)
    if (status) {
      query = query.eq('status', status);
    }

    // 정렬 적용
    query = query.order(sortBy, { ascending: order === 'asc' });

    const { data, error } = await query;

    if (error) return errorResponse(error.message);

    return successResponse(data);
  } catch {
    return errorResponse('책 목록 조회에 실패했어요.');
  }
}

/**
 * POST /api/books
 * 새 책 추가
 *
 * 학습 포인트:
 * - 공통 헬퍼로 중복 제거
 * - 인증 확인 간소화
 * - 책 추가 시 활동 자동 생성
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await getSupabaseClient();
    const body = await request.json();

    // 인증 확인 (헬퍼 사용)
    const { user, error: authError } = await getCurrentUser();
    if (authError) return authError;

    if (!body || typeof body !== 'object' || typeof body.isbn !== 'string') {
      return errorResponse('도서 정보를 확인해 주세요.', 400);
    }
    if (body.source === 'manual') {
      try {
        Object.assign(body, validateManualBook(body));
      } catch (error) {
        return errorResponse(
          error instanceof Error ? error.message : '입력을 확인해 주세요.',
          400
        );
      }
    }
    const admin = createAdminClient();
    const { data: catalog, error: catalogError } = await admin
      .from('global_books')
      .select('id,review_status')
      .eq('isbn', body.isbn)
      .maybeSingle();
    if (catalogError)
      return errorResponse('도서 정보를 확인하지 못했어요.', 500);
    if (!catalog) {
      if (body.source === 'manual') {
        let manual;
        try {
          manual = validateManualBook(body);
        } catch (error) {
          return errorResponse(
            error instanceof Error ? error.message : '입력을 확인해 주세요.',
            400
          );
        }
        // ① 서점에 있는 ISBN 이면 직접 등록 대신 서점 원본으로 넣는다.
        //
        // 왜: isbn 은 UNIQUE 라 진짜 서점 ISBN 이 직접 등록(검수 대기)으로 먼저 들어가면
        // 그 자리를 차지해, 이후 그 책을 담는 모든 사람이 검수 대기·비공개로 묶인다
        // (ISBN 선점). 검색이 안 돼서 진짜 ISBN 을 손으로 넣은 사용자만 있어도 생긴다(2026-12-07).
        // 서점 조회가 실패하면(일시 장애) 등록을 막지 않고 직접 등록으로 넘어간다.
        let foundAtProvider = false;
        if (isValidIsbn13(manual.isbn)) {
          try {
            foundAtProvider = await tryProviderCatalog(manual.isbn);
          } catch (error) {
            console.warn(
              '직접 등록 서점 확인 실패 — 직접 등록으로 진행:',
              error
            );
          }
        }
        if (!foundAtProvider) {
          // ② 서버(관리자 키)가 직접 등록 행을 넣는다.
          //
          // 사용자 세션의 global_books INSERT 권한은 없앴다(20261207020000). 관리자 키는
          // DB 가드(guard_catalog_submission)의 강제 덮어쓰기를 건너뛰므로, 출처·검수 상태·
          // 제출자를 여기서 직접 정한다. 입력은 validateManualBook 결과만 쓴다(본문 통째 X).
          //
          // 표지 주소를 꼭 함께 넘긴다. 여기서 카탈로그 행을 먼저 만들면 books 트리거
          // (apply_book_catalog_review)는 이 행을 찾아 표지를 **카탈로그 값으로 덮어쓴다**.
          // 예전엔 validateManualBook 결과(제목·저자 등)만 넣어 올린 표지가 기록과 검수 화면
          // 모두에서 "표지 없음"이 됐다(2026-11-03, 파일은 Storage 에 남아 있었다).
          // 주소가 정말 제출자가 올린 파일인지는 DB 가드(is_own_manual_cover)가 다시 본다.
          const { error } = await admin.from('global_books').insert({
            ...manual,
            cover_image:
              typeof body.cover_image === 'string' && body.cover_image
                ? body.cover_image
                : null,
            source: 'manual',
            review_status: 'pending',
            submitted_by: user.id,
          });
          if (error && error.code !== '23505')
            return errorResponse('등록 요청 저장에 실패했어요.', 500);
        }
      } else {
        // 브라우저의 source/제목/표지를 신뢰하지 않고 공급자에서 직접 확인한다.
        await ensureProviderCatalog(body.isbn);
      }
    }
    // source_url은 공용 검수 자료이며 독서 기록의 컬럼이 아니다.
    const { source_url: _sourceUrl, ...readingInput } = body;

    // 2. 사용자 책장에 추가
    //
    // 인생책은 '책' 단위 속성이라 재독을 담을 때 양쪽을 맞춰야 한다.
    // - 1회독 때 꼽아뒀으면 등록 폼 체크가 꺼져 있어도 새 회독은 인생책이다
    // - 이번에 꼽았으면 아래에서 기존 회독들에도 반영한다
    const isLifeBook =
      body.is_life_book === true ||
      (await hasLifeBookReading(supabase, user!.id, body.isbn));

    const { data, error } = await supabase
      .from('books')
      .insert({
        ...readingInput,
        is_life_book: isLifeBook,
        user_id: user!.id,
      })
      .select()
      .single();

    if (error) return errorResponse(error.message);

    if (isLifeBook) {
      await syncLifeBookAcrossReadings({
        supabase,
        userId: user!.id,
        isbn: data.isbn,
        isLifeBook: true,
        exceptBookId: data.id,
      });
    }

    // 3. 활동 생성
    // 담는 순간 이미 완독이면 "완독했어요"가 사실에 가깝다. 담기와 완독을 둘 다 남기면
    // 같은 시각에 두 줄이 겹쳐 스트림만 지저분해진다(PATCH의 완독 처리와 같은 규칙).
    await createActivity({
      supabase,
      userId: user!.id,
      bookId: data.id,
      activityType:
        body.status === 'completed' ? 'book_completed' : 'book_added',
    });

    revalidateBookInfoPages();
    return successResponse(data, 201);
  } catch {
    return errorResponse('책 추가에 실패했어요.');
  }
}
