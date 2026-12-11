import { createAnonClient } from '@/shared/config/supabase/anon';

import { getCurrentLibraryYear } from '../model/libraryPeriod';
import {
  countShelf,
  type ShelfCounts,
  toShelfBookKey,
} from '../model/shelfCounts';

import type { Book } from '../types';
import type { SupabaseClient } from '@supabase/supabase-js';

/** 공유 이미지의 책장에 세울 한 권 — 서재 책장과 같은 칸(표지·책등·두께·인생책·별점) */
export type PublicShelfBook = Pick<
  Book,
  | 'id'
  | 'isbn'
  | 'title'
  | 'cover_image'
  | 'spine_image'
  | 'thickness_mm'
  | 'is_life_book'
  | 'rating'
  | 'completed_date'
  | 'completed_year'
>;

/** 공유 카드에 들어가는 책장 요약 */
export type PublicShelfSummary = ShelfCounts & {
  /** 서로 다른 공개 완독 책 — 최근 완독 먼저(재독은 가장 최근 회독 하나) */
  books: PublicShelfBook[];
  /** 그중 인생책 권수 */
  lifeBooks: number;
  /** 최근 완독한 책의 표지 URL — 최신순, 최대 COVER_LIMIT 장 */
  covers: string[];
};

/** 공유 카드 상단에 세울 표지 수 (소개 페이지 '공개 서재' 카드와 같은 5장) */
export const COVER_LIMIT = 5;

const selectPublicCompleted = <Columns extends string>(
  supabase: SupabaseClient,
  userId: string,
  columns: Columns
) =>
  supabase
    .from('books')
    .select(columns)
    .eq('user_id', userId)
    .eq('status', 'completed')
    .eq('is_public', true)
    .order('completed_date', { ascending: false, nullsFirst: false });

/** 서재 메타데이터의 권수와 분류만 조회한다. 공유 이미지용 표지와 인생책은 필요 없다. */
export const getPublicShelfCounts = async (
  userId: string
): Promise<ShelfCounts> => {
  const { data, error } = await selectPublicCompleted(
    createAnonClient(),
    userId,
    'id, isbn, category, completed_date, completed_year'
  );

  if (error) {
    console.error('공개 책장 권수 조회 실패:', error.message);
  }

  return countShelf(error ? [] : (data ?? []), getCurrentLibraryYear());
};

/**
 * 공유 이미지용 책장 요약 — 권수(전체·올해·인생책), 명함용 분류와 표지를 읽는다.
 *
 * getOverallStats 를 쓰지 않는 이유는 두 가지다.
 * 1. 그쪽은 책 row 를 통째로 select 해 연도별·카테고리별 분포까지 계산한다.
 *    카드에 필요한 건 숫자 두 개뿐이라 count 쿼리로 충분하다.
 * 2. 그쪽은 쿠키 기반 클라이언트를 쓴다. 공유 카드는 **누가 보든 같아야** 하므로
 *    세션을 읽지 않는 익명 클라이언트로 조회한다.
 *
 * 대신 **집계 술어는 getOverallStats 와 똑같이 맞춘다** — 카드에 "12권"이라 적혔는데
 * 링크를 눌러 들어간 화면의 통계가 9권이면 둘 중 하나는 거짓말이 된다.
 * 기준: status='completed' + is_public=true
 * (완독 시점을 모르는 책도 센다 — getOverallStats 와 같은 규칙. 전에는 완독일 없는
 *  책을 뺐지만, 날짜를 모르는 인생책도 '읽은 책'이라 20261022000002 부터 센다)
 * 그리고 **재독은 한 권으로 센다** — 서재 화면이 회독을 합쳐 보여주므로
 * count 로 row 를 세면 2회독한 책 때문에 카드 숫자만 커진다.
 *
 * 조회 실패는 **각각 격리한다** — 인생책 한 줄 때문에 총 권수까지 버리지 않는다.
 * 카드가 깨지는 것보다 빈 선반이 낫지만, 아는 숫자까지 버릴 이유는 없다.
 */
export const getPublicShelfSummary = async (
  userId: string,
  /**
   * 조회에 쓸 클라이언트. 기본은 익명 — 체험 계정 본인만 자기 세션으로 부른다
   * (체험 책은 RLS 로 본인에게만 보여서 익명으로는 0권이 된다. is_public 조건은 그대로다)
   */
  client?: SupabaseClient
): Promise<PublicShelfSummary> => {
  const supabase = client ?? createAnonClient();

  // count 대신 id·isbn 을 받아 와서 '서로 다른 책' 수를 센다. 카드에 필요한 건
  // 숫자 두 개뿐이지만, 재독을 걸러내려면 어떤 책인지 알아야 한다.
  // 표지도 같은 행에서 뽑는다 — 쿼리를 하나 더 보내지 않고, 숫자와 표지가
  // **같은 공개 범위**에서 나오게 하기 위해서다(비공개 책 표지가 카드에 실리면 안 된다).
  // (한 사람 책장이라 수백 행이어도 짧은 문자열 몇 개씩이라 부담이 없다)
  // 분류·완독 시점은 명함(성향 첫인상·올해 권수)용 — 서재 화면과 같은 countShelf 로 센다.
  // 제목·책등·두께·인생책·별점은 스토리 이미지의 책장용 — 서재 책장과 같은 규칙으로 세운다
  const publicCompleted = () =>
    selectPublicCompleted(
      supabase,
      userId,
      'id, isbn, title, cover_image, spine_image, thickness_mm, is_life_book, rating, category, completed_date, completed_year'
    );

  // 같은 책 판정(ISBN, 없으면 id)과 올해 권수는 countShelf 가 한다.
  // 여기는 한 사람의 완독 목록만 다루므로 user_id·status 는 이미 쿼리에서 고정돼 있다.
  const currentYear = getCurrentLibraryYear();

  const [totalResult, lifeResult] = await Promise.all([
    publicCompleted(),
    // 인생책은 books.is_life_book 컬럼이다. 예전에는 rating=10 이라는 매직값이었지만
    // 20260728000005 마이그레이션이 그 행들을 rating=5 + is_life_book=true 로 백필하고
    // CHECK 에서 10 을 뺐다 — 옛 조건을 그대로 두면 조용히 0 만 세게 된다.
    publicCompleted().eq('is_life_book', true),
  ]);

  // 총 권수를 못 세면 카드에 쓸 것이 없다 — 빈 선반으로 떨어진다
  if (totalResult.error) {
    console.error('공개 책장 권수 조회 실패:', totalResult.error.message);
    return {
      totalBooks: 0,
      yearBooks: 0,
      categories: [],
      books: [],
      lifeBooks: 0,
      covers: [],
    };
  }

  const counts = countShelf(totalResult.data ?? [], currentYear);

  // 재독은 한 권 — 최신순이라 처음 만난 행이 가장 최근 회독이다
  const seen = new Set<string>();
  const books: PublicShelfBook[] = [];
  for (const row of totalResult.data ?? []) {
    const key = toShelfBookKey(row);
    if (seen.has(key)) continue;
    seen.add(key);
    books.push(row);
  }

  // 재독한 책은 같은 표지가 두 번 나온다 — Set 으로 걸러 서로 다른 표지만 세운다
  const covers = [
    ...new Set(
      (totalResult.data ?? [])
        .map((row) => row.cover_image)
        .filter((url): url is string => Boolean(url))
    ),
  ].slice(0, COVER_LIMIT);

  // 인생책만 실패했으면 그 줄만 뺀다. 예전에는 둘 중 하나만 실패해도 0/0 을 돌려줬는데,
  // is_life_book 컬럼이 아직 없던 배포 직후 그 경로를 타면서 155권 읽은 책장이
  // "빈 선반"으로 나갔다(2026-07-29). 크롤러가 그 카드를 한동안 들고 있으므로,
  // 한쪽이 죽어도 살아 있는 숫자는 내보낸다.
  if (lifeResult.error) {
    console.error('인생책 권수 조회 실패:', lifeResult.error.message);
    return { ...counts, books, lifeBooks: 0, covers };
  }

  return {
    ...counts,
    books,
    lifeBooks: countShelf(lifeResult.data ?? [], currentYear).totalBooks,
    covers,
  };
};
