'use client';

import { useId, useRef, useState } from 'react';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  Textarea,
} from '@repo/ui';
import { ClipboardPaste, Lock, Plus, Quote, X } from 'lucide-react';

import {
  countQuoteChars,
  normalizeQuoteText,
  QUOTE_MAX_LENGTH,
} from '@/entities/quote';

import { QUOTE_DRAFTS_MAX } from '../model/quoteDrafts';
import { QuotePasteEditor } from './QuotePasteEditor';

import type { QuoteDraftInput } from '../model/quoteDrafts';

type QuoteDraftsFieldProps = {
  value: QuoteDraftInput[];
  onChange: (next: QuoteDraftInput[]) => void;
};

/**
 * 도서 등록 폼의 "내가 모은 문장(선택)" 칸 (HJ, 2026-11-09).
 *
 * 입력칸은 개별 추가하거나 여러 문장을 붙여넣을 때만 표시한다.
 * 값은 등록 화면이 쥐고 있다가, 책이 저장된 뒤 addQuotesAction 으로 한 번에 저장한다.
 * (BookFormData 에 넣지 않는 이유: 그 객체는 그대로 books 행이 된다. 문장은 다른 테이블이다)
 */
export const QuoteDraftsField = ({
  value,
  onChange,
}: QuoteDraftsFieldProps) => {
  const id = useId();
  const nextFocusIndex = useRef<number | null>(null);
  const [pasting, setPasting] = useState(false);
  const remaining = QUOTE_DRAFTS_MAX - value.length;

  const update = (index: number, patch: Partial<QuoteDraftInput>) =>
    onChange(
      value.map((draft, i) => (i === index ? { ...draft, ...patch } : draft))
    );

  return (
    <div className='space-y-3'>
      <div className='flex items-center gap-2'>
        <Label htmlFor={value.length ? `${id}-0` : undefined}>
          <Quote
            className='h-4 w-4 shrink-0 text-muted-foreground'
            aria-hidden
          />
          내가 모은 문장
        </Label>
        <span className='inline-flex items-center gap-1 text-xs text-muted-foreground'>
          <Lock className='h-3 w-3' aria-hidden />
          나만 보기
        </span>
      </div>

      {value.map((draft, index) => {
        const length = countQuoteChars(normalizeQuoteText(draft.text));
        const over = length > QUOTE_MAX_LENGTH;
        return (
          <div key={index} className='space-y-2 border-l-2 border-line pl-3'>
            <Textarea
              id={`${id}-${index}`}
              ref={(input) => {
                if (!input || nextFocusIndex.current !== index) return;
                nextFocusIndex.current = null;
                input.focus();
              }}
              value={draft.text}
              onChange={(e) => update(index, { text: e.target.value })}
              placeholder='마음에 남은 문장을 적어 주세요'
              aria-label={`문장 ${index + 1}`}
              aria-invalid={over || undefined}
              rows={2}
            />
            <div className='flex items-center gap-2'>
              <Input
                value={draft.page}
                onChange={(e) => update(index, { page: e.target.value })}
                inputMode='numeric'
                placeholder='쪽수 (선택)'
                aria-label={`문장 ${index + 1} 쪽수`}
                className='h-8 w-28'
              />
              <span
                className={`text-xs ${over ? 'text-destructive' : 'text-muted-foreground'}`}
                aria-live='polite'
              >
                {length}/{QUOTE_MAX_LENGTH}
              </span>
              <Button
                type='button'
                variant='ghost'
                size='icon-sm'
                className='ml-auto'
                aria-label={`문장 ${index + 1} 빼기`}
                onClick={() => onChange(value.filter((_, i) => i !== index))}
              >
                <X className='size-3.5' aria-hidden />
              </Button>
            </div>
          </div>
        );
      })}

      {remaining > 0 && (
        <div className='flex flex-wrap gap-2'>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => {
              nextFocusIndex.current = value.length;
              onChange([...value, { text: '', page: '' }]);
            }}
          >
            <Plus aria-hidden />
            문장 추가
          </Button>
          <Dialog open={pasting} onOpenChange={setPasting}>
            <DialogTrigger asChild>
              <Button type='button' variant='outline' size='sm'>
                <ClipboardPaste aria-hidden />
                한꺼번에 붙여넣기
              </Button>
            </DialogTrigger>
            <DialogContent
              className='max-h-[85dvh] overflow-y-auto p-3 max-sm:max-w-[calc(100%-1.5rem)] sm:p-4'
              showCloseButton={false}
            >
              <DialogTitle className='sr-only'>한꺼번에 붙여넣기</DialogTitle>
              <DialogDescription className='sr-only'>
                붙여넣은 문장을 나눈 뒤 등록 폼에 추가할 문장을 선택해요.
              </DialogDescription>
              <QuotePasteEditor
                onCancel={() => setPasting(false)}
                onConfirm={(drafts) => {
                  onChange([...value, ...drafts]);
                  setPasting(false);
                }}
                maxQuotes={remaining}
                confirmAction='추가하기'
                className='rounded-none border-0 p-0'
              />
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
};

/** 등록 버튼을 막을지 — 최대 글자 수(QUOTE_MAX_LENGTH)를 넘긴 칸이 있으면 저장 전에 알려 준다 */
export const hasInvalidQuoteDraft = (drafts: QuoteDraftInput[]) =>
  drafts.some(
    (draft) =>
      countQuoteChars(normalizeQuoteText(draft.text)) > QUOTE_MAX_LENGTH
  );
