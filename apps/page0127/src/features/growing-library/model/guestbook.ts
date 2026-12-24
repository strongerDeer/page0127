export const GUESTBOOK_MAX_LENGTH = 40;
export const GUESTBOOK_LIMIT_PER_DAY = 5;
export const GUESTBOOK_LIMIT_PER_ROOM = 2;
export const GUESTBOOK_WINDOW_SIZE = 6;
export const GUESTBOOK_PAGE_SIZE = 24;

export type GuestbookEntry = {
  id: string;
  name: string;
  text: string;
  isPublic: boolean;
  createdAt: string;
  month: number;
  year: number;
  windowSlot: number | null;
  attached: boolean;
  ownedByViewer?: boolean;
};

export type GuestNote = Pick<
  GuestbookEntry,
  'id' | 'name' | 'text' | 'attached' | 'month'
> &
  Partial<Pick<GuestbookEntry, 'year' | 'windowSlot'>>;

export const notesForBoard = (
  notes: GuestNote[],
  upToMonth?: number,
  year?: number
) => {
  const attached = notes.filter((note) => note.attached);
  if (upToMonth === undefined) return attached.slice(0, GUESTBOOK_WINDOW_SIZE);
  return attached
    .filter((note) =>
      note.year === undefined || year === undefined || note.year === year
        ? note.month <= upToMonth
        : note.year < year
    )
    .sort(
      (a, b) =>
        (a.year ?? year ?? 0) - (b.year ?? year ?? 0) || a.month - b.month
    )
    .slice(0, GUESTBOOK_WINDOW_SIZE);
};

export type GuestbookCursor = Pick<GuestbookEntry, 'createdAt' | 'id'>;

export type GuestbookPage = {
  entries: GuestbookEntry[];
  window: GuestbookEntry[];
  next: GuestbookCursor | null;
};

export type GuestbookRoom = {
  roomId: string;
  writer: string | null;
  canManage: boolean;
  canReport?: boolean;
  /** 비로그인 방문자에게 "로그인하고 쪽지 남기기" 링크 — 로그인 뒤 이 방으로 돌아온다 */
  loginHref?: string;
  initial: GuestbookPage | null;
  unreadCount?: number | null;
};
