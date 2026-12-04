import { describe, expect, it } from 'vitest';

import { EDITOR_NOTE_MAX_LENGTH, parseEditorNote } from './editorNote';

describe('parseEditorNote', () => {
  it('공백·줄바꿈을 정리한다', () => {
    expect(parseEditorNote('  첫 줄\r\n\r\n\r\n\r\n둘째 줄  ')).toEqual({
      ok: true,
      value: '첫 줄\n\n둘째 줄',
    });
  });

  it('비우면 null — 노트 지우기', () => {
    expect(parseEditorNote('   ')).toEqual({ ok: true, value: null });
    expect(parseEditorNote(null)).toEqual({ ok: true, value: null });
  });

  it('300자 넘으면 거절', () => {
    const result = parseEditorNote('가'.repeat(EDITOR_NOTE_MAX_LENGTH + 1));
    expect(result.ok).toBe(false);
    expect(parseEditorNote('가'.repeat(EDITOR_NOTE_MAX_LENGTH)).ok).toBe(true);
  });
});
