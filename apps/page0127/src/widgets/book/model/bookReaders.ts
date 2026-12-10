/**
 * 책 상세 "이 책을 읽은 리더" — 책 기록 행을 사람 단위로 묶는다.
 *
 * 학습 포인트:
 * - 같은 사람이 재독하면 행이 여러 개다. 행을 그대로 그리면 한 사람이 두 번 나온다.
 * - 재독 중인 사람의 최근 행은 '읽는 중'이지만 이미 한 번 끝까지 읽었다
 *   → 순서는 최근 행 기준, 상태는 완독을 우선한다.
 */

export type ReaderStatus = 'reading' | 'completed';

/** books 테이블에서 받아 오는 최소 필드 (updated_at 내림차순으로 들어온다고 가정) */
export type BookReaderRow = {
  id: string;
  user_id: string;
  status: ReaderStatus | 'want_to_read';
  is_life_book: boolean | null;
};

export type BookReader = {
  userId: string;
  status: ReaderStatus;
  bookId: string;
  isLifeBook: boolean;
};

export const pickBookReaders = (
  rows: BookReaderRow[],
  max: number
): { readers: BookReader[]; total: number } => {
  // Map 은 처음 넣은 순서를 지킨다 → 그 사람의 가장 최근 행 자리에 고정된다
  const byUser = new Map<string, BookReader>();

  for (const { id, user_id, status, is_life_book } of rows) {
    // '읽고 싶은 책'은 아직 읽지 않았다 — "읽은 리더"가 아니다
    if (status === 'want_to_read') continue;
    const previous = byUser.get(user_id);
    if (previous && (status === 'reading' || previous.status === 'completed')) {
      continue;
    }
    byUser.set(user_id, {
      userId: user_id,
      status,
      bookId: id,
      isLifeBook: status === 'completed' && is_life_book === true,
    });
  }

  const readers = [...byUser.values()];
  return { readers: readers.slice(0, max), total: readers.length };
};

/** 화면에 얼굴로 그리는 리더의 프로필 — 필요한 컬럼만 */
export type ReaderProfile = {
  id: string;
  username: string | null;
  nickname: string | null;
  photo_url: string | null;
};

export type ReaderEntry = Omit<BookReader, 'userId'> & {
  profile: ReaderProfile;
};
