'use client';

import {
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/ui';

import { MIN_COMPLETED_YEAR } from '@/entities/book/model/completedWhen';

import type { BulkCompletionDraft } from '../lib/bulkAdd';

const MODE_OPTIONS: { value: BulkCompletionDraft['mode']; label: string }[] = [
  { value: 'date', label: '같은 날짜' },
  { value: 'year', label: '연도만' },
  { value: 'unknown', label: '잘 모르겠어요' },
];

/**
 * 여러 권의 완독일을 한 번에 고르는 칸 — 등록 폼의 [날짜 ▾][입력] 모양을 그대로 따른다.
 * 검색 화면 "한 번에 담기"와 CSV 일괄 등록 확인 화면이 같이 쓴다.
 */
export const BulkCompletionField = ({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  value: BulkCompletionDraft;
  onChange: (next: BulkCompletionDraft) => void;
  disabled?: boolean;
}) => (
  <div className='flex items-center gap-2'>
    <Select
      value={value.mode}
      onValueChange={(mode) =>
        onChange({ ...value, mode: mode as BulkCompletionDraft['mode'] })
      }
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        aria-label='완독일 기록 방식'
        className='w-auto shrink-0'
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {MODE_OPTIONS.map(({ value: mode, label }) => (
          <SelectItem key={mode} value={mode}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
    {value.mode === 'date' && (
      <Input
        type='date'
        aria-label='완독 날짜'
        value={value.date}
        onChange={(e) => onChange({ ...value, date: e.target.value })}
        disabled={disabled}
        className='w-auto min-w-0 flex-1'
      />
    )}
    {value.mode === 'year' && (
      <Input
        type='number'
        inputMode='numeric'
        aria-label='완독 연도'
        min={MIN_COMPLETED_YEAR}
        placeholder='예: 2015'
        value={value.year}
        onChange={(e) => onChange({ ...value, year: e.target.value })}
        disabled={disabled}
        className='w-auto min-w-0 flex-1'
      />
    )}
  </div>
);
