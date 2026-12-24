import { createClient } from '@/shared/config/supabase/server';
import { getAdminUser } from '@/shared/lib/admin/assertAdmin';

import { checkBook } from '@/features/library-loan/api/checkBook';
import {
  type LoanStatus,
  toIsbn13,
} from '@/features/library-loan/model/loanStatus';

/** 정보나루 하루 한도(IP 미등록 500건)를 한 번에 다 쓰지 않는 상한 */
const MAX_BOOKS = 200;
/** 한꺼번에 던지지 않고 나눠 보낸다 */
const CONCURRENCY = 5;

export const maxDuration = 60;

const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });

/**
 * 내 "읽고 싶은 책"이 도서관에 있는지 확인한다.
 * 조회할 ISBN 은 요청에서 받지 않고 서버가 세션 유저의 DB 에서 읽는다
 * — 누가 아무 ISBN 이나 넣어 API 키의 호출량을 쓰지 못하게.
 */
export async function GET() {
  // 지금은 운영자(HJ)만. 남에게는 기능이 있다는 것도 알리지 않는다
  const user = await getAdminUser();
  if (!user) return reply(null, 404);
  if (!process.env.DATA4LIBRARY_AUTH_KEY) return reply(null, 503);

  const db = await createClient();
  const { data, error } = await db
    .from('books')
    .select('isbn')
    .eq('user_id', user.id)
    .eq('status', 'want_to_read')
    .order('created_at', { ascending: false });
  if (error) return reply(null, 503);

  const isbns = [
    ...new Set(
      (data ?? [])
        .map((row) => toIsbn13(row.isbn))
        .filter((isbn): isbn is string => isbn !== null)
    ),
  ].slice(0, MAX_BOOKS);

  const results: Record<string, LoanStatus> = {};
  let failed = 0;
  for (let i = 0; i < isbns.length; i += CONCURRENCY) {
    const chunk = isbns.slice(i, i + CONCURRENCY);
    const settled = await Promise.allSettled(
      chunk.map((isbn) => checkBook(isbn))
    );
    settled.forEach((outcome, index) => {
      if (outcome.status === 'fulfilled') results[chunk[index]] = outcome.value;
      else failed += 1;
    });
    // 첫 묶음이 전부 실패면 장애·키 문제 — 남은 책까지 부르지 않는다
    if (i === 0 && failed === chunk.length) break;
  }

  if (failed > 0) {
    // 오류 원문에는 키가 든 주소가 섞일 수 있어 건수만 남긴다
    console.warn(`[library-loan] 정보나루 조회 실패 ${failed}건`);
    if (Object.keys(results).length === 0) return reply(null, 502);
  }
  return reply({ results });
}
