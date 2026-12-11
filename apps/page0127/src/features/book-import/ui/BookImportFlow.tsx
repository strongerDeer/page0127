'use client';

import { useId, useMemo, useRef, useState } from 'react';

import {
  BookCover,
  Button,
  Label,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@repo/ui';
import { Check } from 'lucide-react';
import { toast } from 'sonner';

import { isDemoReadOnlyError } from '@/shared/api/demoReadOnly';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { toKstDateKey } from '@/shared/lib/date';
import { resolveSpineImageUrl } from '@/shared/lib/spineImage';

import { BACKGROUND_SPINE_TIMEOUT_MS } from '@/entities/book';

import {
  type BulkCompletionDraft,
  fillMissingCompletion,
  parseBulkCompletion,
} from '@/features/book/lib/bulkAdd';
import { BulkCompletionField } from '@/features/book/ui/BulkCompletionField';

import { bookImportApi } from '../api/bookImportApi';
import { decodeTextFile } from '../model/decodeTextFile';
import { MATCH_BATCH_SIZE, MAX_IMPORT_ROWS } from '../model/limits';
import { parseImportText } from '../model/parseImportText';
import {
  countStates,
  isStoppedImportAction,
  pickedBook,
  type ReviewItem,
  type ReviewState,
  reviewStates,
  selectedItems,
  type StoppedImportAction,
  toImportPayload,
  toReviewItems,
} from '../model/review';
import { BookImportResults } from './BookImportResults';

import type {
  ImportParseResult,
  ImportResponse,
  MatchResponse,
  MatchResult,
} from '../model/types';
import type { BookStatus, ProviderBook } from '@/entities/book';

type Step = 'input' | 'matching' | 'review' | 'saving';

const EXAMPLE = [
  '제목, 저자, 읽은 날짜, 별점',
  '팩트풀니스, 한스 로슬링, 2024-03-05, 5',
  '불편한 편의점, 김호연, 2024.07, 4',
  '9788936434120',
].join('\n');

const STATUS_LABEL: Record<BookStatus, string> = {
  completed: '읽은 책 (완독)',
  reading: '읽는 중',
  want_to_read: '읽고 싶은 책',
};

const STATE_LABEL: Record<Exclude<ReviewState, 'ready'>, string> = {
  choose: '어떤 책인지 골라 주세요',
  notFound: '찾지 못했어요',
  existing: '이미 서재에 있음',
  duplicate: '위에서 같은 책을 골랐어요',
  resolveStopped: '중단 기록을 어떻게 담을지 골라 주세요',
  skippedStopped: '이번에는 담지 않아요',
};

/**
 * 표·CSV 로 책 여러 권을 한 번에 담는 흐름
 *
 * 단계: 붙여넣기/파일 → 책 찾기(20줄씩) → 확인 화면 → 한 번에 담기
 *
 * 학습 포인트:
 * - 확인 화면을 건너뛰지 않는다. 제목만으로 찾으면 해설서·개정판이 섞여 나올 수 있어
 *   사용자가 한 번 훑어보는 단계가 정확도의 마지막 방어선이다
 * - 책등 이미지는 확인 화면이 열리는 순간 브라우저에서 미리 확인해 둔다.
 *   사용자가 목록을 훑는 동안 끝나므로 "담기"를 눌렀을 때 기다릴 일이 거의 없다
 */
export const BookImportFlow = () => {
  const ids = {
    text: useId(),
    file: useId(),
    status: useId(),
    completion: useId(),
  };

  const [step, setStep] = useState<Step>('input');
  const [text, setText] = useState('');
  const [source, setSource] = useState<'paste' | 'file'>('paste');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResponse | null>(null);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [overflowRows, setOverflowRows] = useState<
    ImportParseResult['overflow']
  >([]);
  const [existing, setExisting] = useState<MatchResponse['existing']>({
    isbns: [],
    providerItemIds: [],
  });
  const [defaultStatus, setDefaultStatus] = useState<BookStatus>('completed');
  // 파일에 완독일이 없는 완독 책에 한꺼번에 넣을 완독일. 기본 '모름' = 예전과 같다
  const [completionDraft, setCompletionDraft] = useState<BulkCompletionDraft>(
    () => ({ mode: 'unknown', date: toKstDateKey(new Date()), year: '' })
  );
  const spineChecks = useRef(new Map<string, Promise<string | null>>());

  const parsed = useMemo(() => parseImportText(text), [text]);
  const states = useMemo(
    () => reviewStates(items, existing),
    [items, existing]
  );
  const counts = countStates(states);
  const selected = selectedItems(items, states);
  const hasMissingStatus = items.some((item) => item.row.status === null);
  // 완독으로 담길 책인데 파일에 날짜도 연도도 없는 줄 — 나루토 회원이 담은 뒤 권마다 고친 경우
  const missingCompletionCount = items.filter(
    (item) =>
      !item.excluded &&
      item.row.status !== 'stopped' &&
      (item.row.status ?? defaultStatus) === 'completed' &&
      item.row.completedDate === null &&
      item.row.completedYear === null
  ).length;
  const today = toKstDateKey(new Date());
  const completion = parseBulkCompletion(completionDraft, today);
  const invalidCompletion = missingCompletionCount > 0 && completion === null;
  const hasUnresolvedStopped = counts.resolveStopped > 0;
  // 공개 범위를 고를 수 있는 줄 — 줄마다 보이는 공개 범위 선택과 같은 기준
  const visibilityTargets = items.filter(
    (item, i) =>
      (states[i] === 'ready' && !item.excluded) ||
      states[i] === 'resolveStopped'
  );
  const publicCount = visibilityTargets.filter((item) => item.isPublic).length;

  const checkSpine = (book: ProviderBook) => {
    if (!spineChecks.current.has(book.isbn)) {
      // 확인 화면을 보는 동안 뒤에서 돈다 — 모바일 데이터에서는 3초로 모자라 책등이 빠졌다(#345)
      spineChecks.current.set(
        book.isbn,
        resolveSpineImageUrl(book.spineImage, BACKGROUND_SPINE_TIMEOUT_MS)
      );
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setText(decodeTextFile(await file.arrayBuffer()));
      setSource('file');
    } catch {
      toast.error('파일을 읽지 못했어요. CSV 파일인지 확인해 주세요.');
    }
  };

  const handleMatch = async () => {
    const { rows, overflow } = parsed;
    if (rows.length === 0) return;
    if (overflow.length > 0) {
      toast.info(
        `한 번에 ${MAX_IMPORT_ROWS}권까지 담을 수 있어요. 나머지 ${overflow.length}권은 다음에 담아 주세요.`
      );
    }

    setStep('matching');
    setProgress(0);
    const results: MatchResult[] = [];
    const found: MatchResponse['existing'] = { isbns: [], providerItemIds: [] };
    try {
      // 차례로 보낸다 — 묶음을 한꺼번에 쏘면 서버 쪽 공급자 호출이 겹쳐 한도를 넘는다
      for (let start = 0; start < rows.length; start += MATCH_BATCH_SIZE) {
        const batch = rows.slice(start, start + MATCH_BATCH_SIZE);
        const response = await bookImportApi.match(
          batch.map(({ title, author, isbn }) => ({ title, author, isbn }))
        );
        results.push(...response.results);
        found.isbns.push(...response.existing.isbns);
        found.providerItemIds.push(...response.existing.providerItemIds);
        setProgress(Math.round(((start + batch.length) / rows.length) * 100));
      }
    } catch {
      toast.error('책을 찾는 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.');
      setStep('input');
      return;
    }

    const next = toReviewItems(rows, results);
    next.forEach((item) => {
      const book = pickedBook(item);
      if (book) checkSpine(book);
    });
    setItems(next);
    setOverflowRows(overflow);
    setExisting(found);
    setStep('review');
  };

  const updateItem = (index: number, patch: Partial<ReviewItem>) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  };

  /** 공개 범위 일괄 변경 — 이미 서재에 있거나 못 찾은 줄은 담기지 않으니 그대로 둔다 */
  const setAllVisibility = (isPublic: boolean) => {
    setItems((prev) =>
      prev.map((item, i) =>
        states[i] === 'ready' || states[i] === 'resolveStopped'
          ? { ...item, isPublic }
          : item
      )
    );
  };

  const handlePick = (index: number, value: string) => {
    const picked = Number(value);
    const book = items[index].candidates[picked];
    if (book) checkSpine(book);
    updateItem(index, { picked, excluded: false });
  };

  const handleSave = async () => {
    if (hasUnresolvedStopped || invalidCompletion) return;
    if (selected.length === 0) {
      setResult({ added: 0, skipped: 0, failed: 0 });
      return;
    }
    setStep('saving');
    try {
      // 확인 화면을 보는 동안 대부분 끝나 있다. 남은 것도 한 장당 최대 10초다
      const spineOk = new Map<string, boolean>();
      await Promise.all(
        selected.map(async (item) => {
          const book = pickedBook(item)!;
          checkSpine(book);
          spineOk.set(book.isbn, !!(await spineChecks.current.get(book.isbn)));
        })
      );
      const payload = fillMissingCompletion(
        toImportPayload(
          selected,
          defaultStatus,
          (book) => spineOk.get(book.isbn) ?? false
        ),
        completion ?? { mode: 'unknown' },
        today
      );
      const result = await bookImportApi.importBooks(payload);

      trackEvent('book_import', {
        source,
        rows: items.length,
        selected: payload.length,
        added: result.added,
        skipped: result.skipped,
        failed: result.failed,
      });

      setResult(result);
    } catch (error) {
      // 체험 계정이면 인터셉터가 이미 안내했다 — 실패 문구를 겹치지 않는다
      if (!isDemoReadOnlyError(error)) {
        toast.error('책을 담지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      }
      setStep('review');
    }
  };

  if (result) {
    return (
      <BookImportResults
        items={items}
        states={states}
        overflow={overflowRows}
        result={result}
        onEdit={() => {
          setResult(null);
          setStep('input');
        }}
      />
    );
  }

  if (step === 'input' || step === 'matching') {
    const matching = step === 'matching';
    return (
      <div className='space-y-6'>
        <div className='space-y-2 text-sm text-text-subtle'>
          <p>
            엑셀·구글 시트에서 표를 복사해 붙여넣거나 CSV 파일을 올려 주세요. 한
            줄에 한 권, 최대 {MAX_IMPORT_ROWS}권까지 담을 수 있어요.
          </p>
          <p>
            <span className='font-medium text-text-strong'>제목</span>만 있어도
            되고, 저자·ISBN·시작일·읽은 날짜·별점·한줄평·상태·메모·태그 열이
            있으면 같이 옮겨요. 첫 줄에 열 이름(제목, 저자…)을 적어 주면 순서는
            상관없어요.
          </p>
          <p>
            공개 범위가 없는 책은 공개로 담아요. 확인 화면에서 한꺼번에 바꿀 수
            있어요.
          </p>
        </div>

        <div className='space-y-2'>
          <Label htmlFor={ids.text}>책 목록</Label>
          <Textarea
            id={ids.text}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSource('paste');
            }}
            placeholder={EXAMPLE}
            rows={10}
            disabled={matching}
            className='min-h-48 text-sm'
          />
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <label
              htmlFor={ids.file}
              className='cursor-pointer text-sm text-text-subtle underline underline-offset-4'
            >
              CSV 파일 올리기
              <input
                id={ids.file}
                type='file'
                accept='.csv,.tsv,.txt,text/csv,text/plain'
                className='sr-only'
                disabled={matching}
                onChange={(e) => {
                  void handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {parsed.rows.length > 0 && (
              <p className='text-sm text-text-subtle'>
                {parsed.rows.length}권을 읽었어요
                {parsed.overflow.length > 0 &&
                  ` (나머지 ${parsed.overflow.length}권은 다음에)`}
              </p>
            )}
          </div>
        </div>

        {matching ? (
          <div className='space-y-2'>
            <Progress value={progress} aria-label='책 찾는 중' />
            <p className='text-center text-sm text-text-subtle'>
              책을 찾고 있어요… {progress}%
            </p>
          </div>
        ) : (
          <Button
            className='w-full'
            onClick={handleMatch}
            disabled={parsed.rows.length === 0}
          >
            {parsed.rows.length > 0
              ? `${parsed.rows.length}권 찾기`
              : '책 찾기'}
          </Button>
        )}
      </div>
    );
  }

  const saving = step === 'saving';
  return (
    <div className='space-y-6'>
      <div className='space-y-1'>
        <p className='text-base font-medium text-text-strong'>
          {items.length}권 중{' '}
          {counts.ready + counts.resolveStopped + counts.skippedStopped}권을
          찾았어요
        </p>
        <p className='text-sm text-text-subtle'>
          {[
            counts.choose > 0 && `골라야 할 책 ${counts.choose}권`,
            hasUnresolvedStopped &&
              `처리 방법을 골라야 할 중단 기록 ${counts.resolveStopped}권`,
            counts.notFound > 0 && `못 찾은 책 ${counts.notFound}권`,
            counts.existing > 0 && `이미 서재에 있는 책 ${counts.existing}권`,
          ]
            .filter(Boolean)
            .join(' · ') || '모두 찾았어요. 맞는지 한 번만 훑어봐 주세요.'}
        </p>
      </div>

      {hasMissingStatus && (
        <div className='space-y-2'>
          <Label htmlFor={ids.status}>상태를 확인할 수 없는 책은</Label>
          <Select
            value={defaultStatus}
            onValueChange={(value) => setDefaultStatus(value as BookStatus)}
            disabled={saving}
          >
            <SelectTrigger id={ids.status} className='w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(STATUS_LABEL) as BookStatus[]).map((status) => (
                <SelectItem key={status} value={status}>
                  {STATUS_LABEL[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {missingCompletionCount > 0 && (
        <div className='space-y-2'>
          <Label htmlFor={ids.completion}>
            완독일이 적혀 있지 않은 완독 책 {missingCompletionCount}권은
          </Label>
          <BulkCompletionField
            id={ids.completion}
            value={completionDraft}
            onChange={setCompletionDraft}
            disabled={saving}
          />
          {invalidCompletion && (
            <p className='text-sm text-destructive'>
              연도를 {today.slice(0, 4)}년까지 숫자로 적어 주세요.
            </p>
          )}
        </div>
      )}

      {visibilityTargets.length > 0 && (
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <p className='text-sm text-text-subtle'>
            공개 {publicCount}권 · 비공개{' '}
            {visibilityTargets.length - publicCount}권
          </p>
          <div className='flex gap-2'>
            <Button
              variant='outline'
              size='sm'
              onClick={() => setAllVisibility(true)}
              disabled={saving || publicCount === visibilityTargets.length}
            >
              모두 공개
            </Button>
            <Button
              variant='outline'
              size='sm'
              onClick={() => setAllVisibility(false)}
              disabled={saving || publicCount === 0}
            >
              모두 비공개
            </Button>
          </div>
        </div>
      )}

      <ul className='divide-y divide-line-soft border-y border-line'>
        {items.map((item, index) => (
          <ReviewRow
            key={item.row.line}
            item={item}
            state={states[index]}
            disabled={saving}
            onToggle={(checked) => updateItem(index, { excluded: !checked })}
            onPick={(value) => handlePick(index, value)}
            onStoppedAction={(stoppedAction) =>
              updateItem(index, { stoppedAction })
            }
            onVisibilityChange={(isPublic) => updateItem(index, { isPublic })}
          />
        ))}
      </ul>

      <div className='flex flex-col gap-2 sm:flex-row-reverse'>
        <Button
          className='sm:flex-1'
          onClick={handleSave}
          disabled={saving || hasUnresolvedStopped || invalidCompletion}
        >
          {saving
            ? '담는 중…'
            : selected.length === 0
              ? '결과 보기'
              : `${selected.length}권 서재에 담기`}
        </Button>
        <Button
          variant='outline'
          onClick={() => setStep('input')}
          disabled={saving}
        >
          목록 수정
        </Button>
      </div>
    </div>
  );
};

type ReviewRowProps = {
  item: ReviewItem;
  state: ReviewState;
  disabled: boolean;
  onToggle: (checked: boolean) => void;
  onPick: (value: string) => void;
  onStoppedAction: (action: StoppedImportAction) => void;
  onVisibilityChange: (isPublic: boolean) => void;
};

/**
 * 확인 화면 한 줄 — 표에 적힌 값과 찾은 책을 나란히 둔다.
 * 사용자가 "이 줄이 이 책이 맞나"를 바로 비교할 수 있어야 한다.
 */
const ReviewRow = ({
  item,
  state,
  disabled,
  onToggle,
  onPick,
  onStoppedAction,
  onVisibilityChange,
}: ReviewRowProps) => {
  const checkId = useId();
  const pickId = useId();
  const stoppedActionId = useId();
  const visibilityId = useId();
  const book = pickedBook(item);
  const ready = state === 'ready';
  const isExisting = state === 'existing';
  const showStoppedAction =
    item.row.status === 'stopped' &&
    (state === 'resolveStopped' || state === 'skippedStopped' || ready);
  const typed = [item.row.title || item.row.isbn, item.row.author]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className='flex items-start gap-3 py-3.5'>
      <input
        id={checkId}
        type='checkbox'
        checked={ready && !item.excluded}
        disabled={!ready || disabled}
        onChange={(e) => onToggle(e.target.checked)}
        className='mt-1 h-4 w-4 shrink-0'
        aria-label={`${book?.title ?? typed} 담기`}
      />
      {book ? (
        <BookCover
          src={book.coverImage}
          title={book.title}
          decorative
          size='xs'
          // 이미 서재에 있는 줄은 담기지 않는다 — 표지·제목은 흐리게, 표시는 또렷하게
          className={isExisting ? 'opacity-50' : undefined}
        />
      ) : (
        <div
          className='book-cover-box h-16 shrink-0 rounded bg-sunken'
          aria-hidden
        />
      )}

      <div className='min-w-0 flex-1 space-y-1'>
        {isExisting && (
          <span className='inline-flex items-center gap-1 rounded-full bg-sunken px-2 py-0.5 text-xs font-medium text-text-strong'>
            <Check size={12} aria-hidden />
            이미 서재에 있음
          </span>
        )}
        <label htmlFor={checkId} className='block'>
          <span
            className={`block truncate text-sm font-medium ${isExisting ? 'text-text-subtle' : 'text-text-strong'}`}
          >
            {book?.title ?? typed}
          </span>
          {book && (
            <span className='block truncate text-xs text-text-subtle'>
              {book.author} · {book.publisher}
            </span>
          )}
        </label>
        <p className='truncate text-xs text-text-subtle'>
          표 {item.row.line}번째 줄: {typed}
        </p>
        {item.row.startDate && (
          <p className='text-xs text-text-subtle'>
            시작일 {item.row.startDate}
          </p>
        )}
        {item.row.isLifeBook && (
          <p className='text-xs text-text-subtle'>인생책</p>
        )}
        {state !== 'ready' && !isExisting && (
          <p
            className={`text-xs ${state === 'choose' ? 'font-medium text-text-strong' : 'text-text-subtle'}`}
          >
            {STATE_LABEL[state]}
            {state === 'notFound' && ' — 책 추가에서 직접 검색해 주세요.'}
          </p>
        )}
        {showStoppedAction && (
          <div className='space-y-1'>
            <Label htmlFor={stoppedActionId} className='text-xs'>
              중단한 책
            </Label>
            <Select
              value={item.stoppedAction ?? ''}
              onValueChange={(value) => {
                if (isStoppedImportAction(value)) onStoppedAction(value);
              }}
              disabled={disabled}
            >
              <SelectTrigger
                id={stoppedActionId}
                size='sm'
                className='w-full'
                aria-label={`${book?.title ?? typed}의 중단 기록 처리`}
              >
                <SelectValue placeholder='처리 방법 고르기' />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='reading'>읽는 중으로 담기</SelectItem>
                <SelectItem value='want_to_read'>
                  읽고 싶은 책으로 담기
                </SelectItem>
                <SelectItem value='skip'>담지 않기</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        {item.candidates.length > 1 && (
          <Select
            value={item.picked === null ? '' : String(item.picked)}
            onValueChange={onPick}
            disabled={disabled}
          >
            <SelectTrigger
              id={pickId}
              size='sm'
              className='w-full'
              aria-label='다른 책 고르기'
            >
              <SelectValue placeholder='후보에서 고르기' />
            </SelectTrigger>
            <SelectContent>
              {item.candidates.map((candidate, i) => (
                <SelectItem key={`${candidate.isbn}-${i}`} value={String(i)}>
                  {candidate.title} · {candidate.author} ({candidate.publisher})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {(ready || state === 'resolveStopped') && (
          <div className='flex items-center gap-2'>
            <Label htmlFor={visibilityId} className='text-xs'>
              공개 범위
            </Label>
            <Select
              value={item.isPublic ? 'public' : 'private'}
              onValueChange={(value) => onVisibilityChange(value === 'public')}
              disabled={disabled || item.excluded}
            >
              <SelectTrigger
                id={visibilityId}
                size='sm'
                className='w-28'
                aria-label={`${book?.title ?? typed} 공개 범위`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='private'>비공개</SelectItem>
                <SelectItem value='public'>공개</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
    </li>
  );
};
