'use client';

import { useId, useState } from 'react';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@repo/ui';

import { toKstDateKey } from '@/shared/lib/date';

import { type BulkOptions, parseBulkCompletion } from '../lib/bulkAdd';
import { BulkCompletionField } from './BulkCompletionField';

import type { BulkCompletionDraft } from '../lib/bulkAdd';
import type { BookStatus } from '@/entities/book';

const STATUS_LABEL: Record<BookStatus, string> = {
  completed: '읽은 책 (완독)',
  reading: '읽는 중',
  want_to_read: '읽고 싶은 책',
};

/**
 * 검색 결과에서 고른 책들을 한 번에 담을 때 — 모든 책에 같이 적용할 상태·완독일·공개만 묻는다.
 * 별점·한줄평은 책마다 다르니 여기서 받지 않는다(담은 뒤 책 상세에서 적는다).
 */
export const BulkAddDialog = ({
  open,
  onOpenChange,
  count,
  isLoading,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  isLoading: boolean;
  onSubmit: (options: BulkOptions) => void;
}) => {
  const ids = { status: useId(), completion: useId(), isPublic: useId() };
  const [status, setStatus] = useState<BookStatus>('completed');
  const [completion, setCompletion] = useState<BulkCompletionDraft>(() => ({
    mode: 'date',
    date: toKstDateKey(new Date()),
    year: '',
  }));
  const [isPublic, setIsPublic] = useState(true);

  const today = toKstDateKey(new Date());
  const parsed = parseBulkCompletion(completion, today);
  // 완독이 아니면 완독일은 쓰지 않으니 잘못된 연도도 막지 않는다
  const invalid = status === 'completed' && parsed === null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>{count}권 한 번에 담기</DialogTitle>
          <DialogDescription>
            고른 책 모두에 같이 적용돼요. 이미 서재에 있는 책은 건너뛰어요.
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-5 py-2'>
          <div className='space-y-2'>
            <Label htmlFor={ids.status}>독서 상태</Label>
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as BookStatus)}
              disabled={isLoading}
            >
              <SelectTrigger id={ids.status} className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(STATUS_LABEL) as BookStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {status === 'completed' && (
            <div className='space-y-2'>
              <Label htmlFor={ids.completion}>완독일</Label>
              <BulkCompletionField
                id={ids.completion}
                value={completion}
                onChange={setCompletion}
                disabled={isLoading}
              />
              {invalid && (
                <p className='text-sm text-destructive'>
                  연도를 {today.slice(0, 4)}년까지 숫자로 적어 주세요.
                </p>
              )}
            </div>
          )}

          <div className='flex items-center justify-between gap-4 rounded-2xl bg-sunken px-4 py-3'>
            <div className='space-y-0.5'>
              <Label htmlFor={ids.isPublic}>공개</Label>
              <p className='text-xs text-text-subtle'>
                {isPublic
                  ? '다른 사람들이 이 책들을 볼 수 있어요.'
                  : '비공개예요. 어떤 책인지는 나만 볼 수 있어요. 완독 수와 배지에는 반영돼요.'}
              </p>
            </div>
            <Switch
              id={ids.isPublic}
              checked={isPublic}
              onCheckedChange={setIsPublic}
              disabled={isLoading}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type='button'
            variant='outline'
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            취소
          </Button>
          <Button
            type='button'
            disabled={isLoading || invalid}
            onClick={() =>
              onSubmit({
                status,
                completion: parsed ?? { mode: 'unknown' },
                isPublic,
              })
            }
          >
            {isLoading ? '담는 중...' : `${count}권 담기`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
