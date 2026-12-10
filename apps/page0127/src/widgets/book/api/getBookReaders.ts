// FSD: widgets는 app을 import할 수 없다 (역방향)
// → @/app/api/_helpers/auth의 getSupabaseClient 대신 호출하는 쪽이 클라이언트를 넘긴다
import { fetchAll } from '@/shared/api/fetchAll';

import { getConnectionIds } from '@/entities/follow/api/getConnectionIds';

import {
  type BookReaderRow,
  pickBookReaders,
  type ReaderEntry,
  type ReaderProfile,
} from '../model/bookReaders';

import type { BookReader, ReaderStatus } from '../model/bookReaders';
import type { SupabaseClient } from '@supabase/supabase-js';

import 'server-only';

// 접힌 목록까지 합쳐 그리는 최대 인원 (그 이상은 숫자로만 알린다)
// 얼굴은 나·팔로잉·팔로워만 보여 준다 — 모르는 사람은 숫자로만
const MAX_READERS = 20;
// 재독으로 한 사람이 여러 행을 가질 수 있어, 중복 제거를 감안해 넉넉히 받는다
const FETCH_LIMIT = 60;
// UUID 목록이 REST 요청 URL을 지나치게 길게 만들지 않도록 나눈다.
const FOLLOWING_BATCH_SIZE = 100;
const READER_COLUMNS = 'id, user_id, status, updated_at, is_life_book';

const queryReaderRows = <Columns extends string>(
  supabase: SupabaseClient,
  isbn: string,
  columns: Columns,
  {
    onlyUserIds,
    statuses = ['reading', 'completed'],
  }: {
    onlyUserIds?: string[];
    statuses?: ReaderStatus[];
  } = {}
) => {
  let query = supabase
    .from('books')
    .select(columns)
    .eq('isbn', isbn)
    .in('status', statuses)
    // RLS 만 믿으면 로그인 사용자에게는 자기 비공개 기록까지 섞여 방문자와 숫자가 달라진다.
    // "이 책을 읽은 리더"는 공개 기록으로 명시해 좁힌다.
    .eq('is_public', true);
  if (onlyUserIds) query = query.in('user_id', onlyUserIds);

  // 최근에 기록을 만진 리더가 앞에 온다 — 지금 이 책과 함께 있는 사람
  return query.order('updated_at', { ascending: false }).order('id');
};

/**
 * 이 책을 읽은 리더 "수" — 누가 보든 같은 숫자라 캐시되는 책 정보 페이지에서 그린다.
 * 조회가 깨졌으면 null (화면은 섹션을 접는다).
 */
export const getPublicReaderTotal = async (
  supabase: SupabaseClient,
  isbn: string
): Promise<number | null> => {
  // books.user_id 의 외래키는 auth.users 하나뿐이고 profiles 를 참조하지 않는다.
  // → PostgREST 가 books ↔ profiles 관계를 찾지 못해 중첩 select 조인은 PGRST200 으로 실패한다.
  //   그래서 user_id 를 먼저 모으고 profiles 를 따로 조회하는 2단계 방식을 쓴다.
  const { data, error } = await queryReaderRows(
    supabase,
    isbn,
    'user_id'
  ).limit(FETCH_LIMIT);

  // 에러를 버리면 "리더 없음"과 "쿼리가 깨졌음"이 구분되지 않는다.
  if (error) {
    console.warn(
      `[getBookReaders] 리더 조회 실패 (isbn=${isbn}): ${error.message}`
    );
    return null;
  }
  return new Set((data ?? []).map((row) => row.user_id)).size;
};

/**
 * 나와 이어진 리더(나·팔로잉·팔로워)의 얼굴 — 사람마다 다르므로 로그인한 브라우저가 API 로 받는다.
 * total 은 이어진 사람 수다. 화면은 전체 수(캐시)와 큰 쪽을 쓴다.
 */
export const getConnectedReaders = async (
  supabase: SupabaseClient,
  isbn: string,
  userId: string
): Promise<{ items: ReaderEntry[]; total: number }> => {
  const connectionIds = await getConnectionIds(userId);
  // 전체 60행 안에 안 든 오래된 기록도 놓치지 않도록 이어진 사람만 따로 다시 받는다
  const { data: rows, error } = await queryReaderRows(
    supabase,
    isbn,
    READER_COLUMNS,
    { onlyUserIds: connectionIds }
  ).limit(FETCH_LIMIT);
  if (error) {
    console.warn(
      `[getBookReaders] 이어진 리더 조회 실패 (isbn=${isbn}): ${error.message}`
    );
    return { items: [], total: 0 };
  }

  const { readers, total } = pickBookReaders(
    (rows ?? []) as BookReaderRow[],
    MAX_READERS
  );
  const items = await getReaderProfiles(supabase, readers, isbn);
  return { items, total };
};

const getReaderProfiles = async (
  supabase: SupabaseClient,
  readers: BookReader[],
  isbn: string
): Promise<ReaderEntry[]> => {
  if (readers.length === 0) return [];
  const [{ data: profiles, error: profilesError }, lifeBookIds] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('id, username, nickname, photo_url')
        .in(
          'id',
          readers.map((reader) => reader.userId)
        ),
      getReaderLifeBooks(supabase, isbn, readers),
    ]);

  if (profilesError) {
    console.warn(
      `[getBookReaders] 프로필 조회 실패 (isbn=${isbn}): ${profilesError.message}`
    );
    return [];
  }

  // in() 결과 순서는 보장되지 않으므로 리더 순서대로 다시 맞춘다
  const profileById = new Map(
    ((profiles ?? []) as ReaderProfile[]).map((profile) => [
      profile.id,
      profile,
    ])
  );
  return readers.flatMap((reader) => {
    const profile = profileById.get(reader.userId);
    if (!profile) return [];

    const lifeBookId = lifeBookIds.get(reader.userId);
    return [
      {
        profile,
        status: lifeBookId ? 'completed' : reader.status,
        bookId: lifeBookId ?? reader.bookId,
        isLifeBook: Boolean(lifeBookId) || reader.isLifeBook,
      },
    ];
  });
};

/** 재독 때 생긴 예전 인생책 기록도 연결한다. 표시할 리더의 공개 완독만 한꺼번에 조회한다. */
const getReaderLifeBooks = async (
  supabase: SupabaseClient,
  isbn: string,
  readers: BookReader[]
): Promise<Map<string, string>> => {
  const ids = readers
    .filter((reader) => !reader.isLifeBook)
    .map((reader) => reader.userId);
  const byUser = new Map<string, string>();
  if (ids.length === 0) return byUser;

  const rows = await fetchAll<{ id: string; user_id: string }>(
    (from, to) =>
      supabase
        .from('books')
        .select('id, user_id')
        .eq('isbn', isbn)
        .eq('status', 'completed')
        .eq('is_public', true)
        .eq('is_life_book', true)
        .in('user_id', ids)
        .order('updated_at', { ascending: false })
        .order('id')
        .range(from, to),
    '표시할 리더의 공개 인생책'
  );
  for (const { id, user_id } of rows ?? []) {
    if (!byUser.has(user_id)) byUser.set(user_id, id);
  }
  return byUser;
};

type RecentReaderRow = BookReaderRow & { updated_at: string };

const getRecentFollowingRows = async (
  supabase: SupabaseClient,
  isbn: string,
  ids: string[]
): Promise<RecentReaderRow[]> => {
  const latestByUser = new Map<string, RecentReaderRow>();
  const target = Math.min(ids.length, MAX_READERS);
  for (let offset = 0; latestByUser.size < target; offset += FETCH_LIMIT) {
    const { data, error } = await queryReaderRows(
      supabase,
      isbn,
      READER_COLUMNS,
      { onlyUserIds: ids, statuses: ['completed'] }
    ).range(offset, offset + FETCH_LIMIT - 1);
    if (error) {
      console.warn(
        `[getBookReaders] 팔로우 리더 조회 실패 (isbn=${isbn}): ${error.message}`
      );
      return [];
    }
    for (const row of (data ?? []) as RecentReaderRow[]) {
      if (!latestByUser.has(row.user_id)) latestByUser.set(row.user_id, row);
      if (latestByUser.size === target) break;
    }
    if (!data || data.length < FETCH_LIMIT) break;
  }
  return [...latestByUser.values()];
};

/** 보는 사람이 직접 팔로우하는 사람의 공개 완독만, 최근 기록부터 보여 준다. */
export const getFollowingBookReaders = async (
  supabase: SupabaseClient,
  isbn: string,
  viewerId: string
): Promise<ReaderEntry[]> => {
  const follows = await fetchAll<{ following_id: string }>(
    (from, to) =>
      supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', viewerId)
        .order('following_id')
        .range(from, to),
    '책 상세 팔로잉'
  );
  if (!follows?.length) return [];

  const ids = follows.map((follow) => follow.following_id);
  const batches = Array.from(
    { length: Math.ceil(ids.length / FOLLOWING_BATCH_SIZE) },
    (_, index) =>
      ids.slice(
        index * FOLLOWING_BATCH_SIZE,
        (index + 1) * FOLLOWING_BATCH_SIZE
      )
  );
  // 한 묶음의 상위 20명 바깥에는 전체 상위 20명도 없다.
  const pages = await Promise.all(
    batches.map((batch) => getRecentFollowingRows(supabase, isbn, batch))
  );
  const rows = pages
    .flat()
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  const { readers } = pickBookReaders(rows, MAX_READERS);
  return getReaderProfiles(supabase, readers, isbn);
};
