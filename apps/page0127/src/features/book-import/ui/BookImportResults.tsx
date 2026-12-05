import { useEffect, useRef } from 'react';

import Link from 'next/link';

import { Button } from '@repo/ui';

import { MAX_IMPORT_ROWS } from '../model/limits';
import { pickedBook } from '../model/review';

import type { ReviewItem, ReviewState } from '../model/review';
import type {
  ImportParseResult,
  ImportResponse,
  ImportSaveOmission,
} from '../model/types';

const REASON_LABEL: Record<
  | Exclude<ReviewState, 'ready'>
  | ImportSaveOmission['reason']
  | 'excluded'
  | 'overflow',
  string
> = {
  choose: '후보에서 책을 고르지 않았어요.',
  notFound: '일치하는 책을 찾지 못했어요.',
  existing: '이미 서재에 있어요.',
  duplicate: '같은 책이 목록의 위 줄에 있어요.',
  resolveStopped: '중단 기록의 처리 방법을 고르지 않았어요.',
  skippedStopped: '중단 기록을 건너뛰었어요.',
  excluded: '가져올 책에서 제외했어요.',
  lookupFailed: '저장할 때 책 정보를 불러오지 못했어요.',
  saveFailed: '서재에 저장하지 못했어요.',
  overflow: `한 번에 가져올 수 있는 ${MAX_IMPORT_ROWS}권을 넘었어요.`,
};

type Props = {
  items: ReviewItem[];
  states: ReviewState[];
  overflow: ImportParseResult['overflow'];
  result: ImportResponse;
  onEdit: () => void;
};

export const BookImportResults = ({
  items,
  states,
  overflow,
  result,
  onEdit,
}: Props) => {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const byIsbn = new Map(
    result.omitted?.map(({ isbn, reason }) => [isbn, reason])
  );
  const omitted = items.flatMap((item, index) => {
    const { row, excluded } = item;
    const book = pickedBook(item);
    const state = states[index];
    const reason =
      state === 'ready'
        ? excluded
          ? 'excluded'
          : byIsbn.get(book?.isbn ?? '')
        : state;
    return reason
      ? [
          {
            line: row.line,
            title: row.title || book?.title || row.isbn,
            reason: REASON_LABEL[reason],
          },
        ]
      : [];
  });
  const missing = [
    ...omitted,
    ...overflow.map(({ line, title, isbn }) => ({
      line,
      title: title || isbn,
      reason: REASON_LABEL.overflow,
    })),
  ];
  const totalMissing = items.length + overflow.length - result.added;

  return (
    <section className='space-y-6'>
      <div className='space-y-1'>
        <h2
          ref={heading}
          tabIndex={-1}
          className='text-xl font-semibold text-text-strong'
        >
          가져오기 결과
        </h2>
        <p className='text-sm text-text-subtle'>
          서재에 담은 책 {result.added}권 · 담지 않은 책 {totalMissing}권
        </p>
      </div>

      {missing.length > 0 && (
        <ul
          className='divide-y divide-line-soft border-y border-line'
          aria-label='담지 않은 책'
        >
          {missing.map(({ line, title, reason }) => (
            <li key={line} className='space-y-1 py-3'>
              <p className='text-xs text-text-subtle'>원본 {line}번째 줄</p>
              <p className='break-words text-sm font-medium text-text-strong'>
                {title}
              </p>
              <p className='text-sm text-text-subtle'>{reason}</p>
            </li>
          ))}
        </ul>
      )}
      {totalMissing > missing.length && (
        <p className='text-sm text-text-subtle'>
          {totalMissing - missing.length}권은 어떤 책이 빠졌는지 확인하지
          못했어요.
        </p>
      )}

      <div className='flex flex-col gap-2 sm:flex-row-reverse'>
        <Button asChild className='sm:flex-1'>
          <Link href='/books'>서재로 가기</Link>
        </Button>
        <Button variant='outline' onClick={onEdit}>
          목록 고치기
        </Button>
      </div>
    </section>
  );
};
