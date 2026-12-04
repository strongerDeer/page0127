/** DB CHECK(global_books.editor_note)와 같은 값 */
export const EDITOR_NOTE_MAX_LENGTH = 300;

export type EditorNoteParse =
  { ok: true; value: string | null } | { ok: false; message: string };

/**
 * 어드민이 입력한 에디터 노트를 저장할 값으로 바꾼다.
 * - 앞뒤 공백·윈도 줄바꿈 정리, 세 줄 이상 빈 줄은 한 줄로
 * - 비우면 null(노트 지우기) — 빈 칸이 책 상세에 빈 상자로 뜨지 않게
 * - 300자 넘으면 거절(DB CHECK 와 같은 기준이라 저장 실패를 미리 알려 준다)
 */
export const parseEditorNote = (raw: unknown): EditorNoteParse => {
  if (typeof raw !== 'string') return { ok: true, value: null };
  const value = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!value) return { ok: true, value: null };
  if (value.length > EDITOR_NOTE_MAX_LENGTH) {
    return {
      ok: false,
      message: `에디터 노트는 ${EDITOR_NOTE_MAX_LENGTH}자까지예요(지금 ${value.length}자).`,
    };
  }
  return { ok: true, value };
};
