'use client';

import { useState, useTransition } from 'react';

import { Button, Textarea } from '@repo/ui';
import { toast } from 'sonner';

import { saveEditorNoteAction } from '../api/catalogActions';
import { EDITOR_NOTE_MAX_LENGTH } from '../model/editorNote';

/**
 * 책 한 권의 "page0127. 에디터" 노트 — 저장하면 책 상세에 바로 보인다(캐시를 버림).
 * 비우고 저장하면 노트를 지운다. 리더 기록이 아니니 운영자가 직접 읽고 쓴 내용만.
 */
export const EditorNoteForm = ({
  bookId,
  title,
  initialNote,
}: {
  bookId: string;
  title: string;
  initialNote: string | null;
}) => {
  const [note, setNote] = useState(initialNote ?? '');
  const [saved, setSaved] = useState(initialNote ?? '');
  const [pending, startTransition] = useTransition();
  const dirty = note.trim() !== saved.trim();
  const length = note.trim().length;
  const over = length > EDITOR_NOTE_MAX_LENGTH;

  const save = () => {
    startTransition(async () => {
      const result = await saveEditorNoteAction(bookId, note);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setSaved(note);
      toast.success(
        note.trim() ? `『${title}』 노트를 저장했어요.` : '노트를 삭제했어요.'
      );
    });
  };

  return (
    <div className='space-y-2'>
      <Textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={3}
        aria-label={`『${title}』 에디터 노트`}
        placeholder='이런 분께 권해요 · 읽기 전에 알아 두면 좋은 것 (2~3줄)'
      />
      <div className='flex items-center justify-between gap-2'>
        <span
          className={`text-xs tabular-nums ${over ? 'text-destructive' : 'text-text-subtle'}`}
        >
          {length}/{EDITOR_NOTE_MAX_LENGTH}
        </span>
        <Button
          type='button'
          size='sm'
          disabled={!dirty || over || pending}
          onClick={save}
        >
          {pending ? '저장 중…' : '저장'}
        </Button>
      </div>
    </div>
  );
};
