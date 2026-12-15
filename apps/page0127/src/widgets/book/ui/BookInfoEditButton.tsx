'use client';

import { useState } from 'react';

import dynamic from 'next/dynamic';

import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@repo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookOpen, Check, PenLine } from 'lucide-react';

import {
  bookInfoMeKey,
  readingStatusLabels,
  toMyBookMemo,
} from '../model/bookInfoMe';

import type { BookInfoMe, LibraryRecord } from '../model/bookInfoMe';
import type { Book } from '@/entities/book';

const BookEditor = dynamic(
  () => import('./BookEditPageClient').then((m) => m.BookEditPageClient),
  {
    loading: () => <p role='status'>기록을 불러오는 중…</p>,
  }
);

const statusIcons = {
  want_to_read: Bookmark,
  reading: BookOpen,
  completed: Check,
};

export const BookInfoEditButton = ({
  isbn,
  viewerId,
  record,
  inMemo = false,
}: {
  isbn: string;
  viewerId: string;
  record: LibraryRecord;
  inMemo?: boolean;
}) => {
  const queryClient = useQueryClient();
  // 편집하는 동안 다른 창에서 재독 기록이 갱신돼도 수정 대상은 바뀌지 않는다.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const label = readingStatusLabels[record.status];
  const Icon = statusIcons[record.status];

  const onSaved = (saved: Book) => {
    const queryKey = bookInfoMeKey(isbn, viewerId);
    queryClient.setQueriesData<BookInfoMe | null>({ queryKey }, (current) =>
      current?.record?.id === saved.id
        ? {
            ...current,
            record: { id: saved.id, status: saved.status },
            myBook: current.myBook ? toMyBookMemo(saved) : null,
          }
        : current
    );
    void queryClient.invalidateQueries({ queryKey });
  };

  return (
    <Dialog
      open={editingId !== null}
      onOpenChange={(open) => {
        if (!saving) setEditingId(open ? record.id : null);
      }}
    >
      <DialogTrigger asChild>
        {inMemo ? (
          <Button type='button' variant='ghost' size='sm'>
            <PenLine aria-hidden size={15} />
            기록 수정
          </Button>
        ) : (
          <Button
            type='button'
            variant='outline'
            className='h-10 gap-2 border-primary/30 bg-primary/5 text-primary @max-[20rem]/book-details:gap-1.5 @max-[20rem]/book-details:px-2.5'
            aria-label={`내 서재 · ${label}, 기록 수정`}
          >
            <Icon
              aria-hidden
              size={16}
              className={
                record.status === 'want_to_read'
                  ? 'fill-current @max-[19rem]/book-details:hidden'
                  : '@max-[19rem]/book-details:hidden'
              }
            />
            {label}
            <span className='inline-flex items-center gap-1 border-l border-primary/25 pl-2'>
              <PenLine aria-hidden size={15} />
              <span className='hidden @min-[24rem]/book-details:inline'>
                수정
              </span>
            </span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={!saving}
        className='max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)] gap-3 overflow-clip p-0 sm:max-w-xl'
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className='px-5 pt-5 pr-12 text-left'>
          <DialogTitle>독서 기록 수정</DialogTitle>
        </DialogHeader>
        <div className='min-h-0 min-w-0 overflow-y-auto overscroll-contain scroll-pb-20 px-5'>
          {editingId && (
            <BookEditor
              bookId={editingId}
              dialog={{
                isbn,
                viewerId,
                onSaved,
                onClose: () => setEditingId(null),
                onSavingChange: setSaving,
              }}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
