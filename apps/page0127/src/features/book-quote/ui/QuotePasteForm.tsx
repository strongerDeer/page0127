'use client';

import { useMemo, useRef, useState, useTransition } from 'react';

import { useRouter } from 'next/navigation';

import { Button, Input, Textarea } from '@repo/ui';
import { ArrowUpToLine, ChevronLeft, Scissors } from 'lucide-react';
import { toast } from 'sonner';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import {
  countQuoteChars,
  mergeWithPrevious,
  normalizeQuoteText,
  type PastedQuote,
  QUOTE_MAX_LENGTH,
  QUOTE_MAX_PAGE,
  splitPastedQuotes,
  splitQuoteAt,
} from '@/entities/quote';

import { addQuotesAction } from '../api/quoteActions';
import { QUOTE_BATCH_MAX } from '../model/quoteDrafts';

type QuotePasteFormProps = {
  isbn: string;
  onDone: () => void;
};

/** 미리보기 한 줄 — 저장할지(checked)와 화면용 key 를 덧붙인다 */
type Draft = PastedQuote & { key: number; checked: boolean };

/**
 * [한꺼번에 붙여넣기] (Client Component) — 노션 등에 모아 둔 문장을 한 칸에 붙여넣고,
 * 나눈 결과를 확인·손본 뒤 한 번에 간직한다.
 *
 * 1. 붙여넣기 — 칸 하나. 한 문장만 넣어도 된다.
 * 2. 미리보기 — splitPastedQuotes 가 나눈 결과(브라우저에서 바로, HJ A안 2026-12-04).
 *    체크로 뺄 문장을 고르고, 글을 눌러 고치고, [위와 합치기]·[여기서 나누기]로 경계를 바로잡는다.
 * 3. 저장 — addQuotesAction(서버가 parseQuoteInput 으로 한 번 더 검사, 하나라도 틀리면 전부 안 넣음).
 *
 * 나누기 결과는 "제안"이다. 미리보기 상태(drafts)가 진짜 값이고, 붙여넣은 원문은
 * [다시 붙여넣기]로 돌아갈 때를 위해 남겨 둔다.
 */
export const QuotePasteForm = ({ isbn, onDone }: QuotePasteFormProps) => {
  const router = useRouter();
  const [raw, setRaw] = useState('');
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [editingKey, setEditingKey] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  // key 는 합치기·나누기 뒤에도 겹치지 않게 계속 늘린다(배열 순서를 key 로 쓰면 고치던 칸이 바뀐다)
  const nextKey = useRef(0);

  const withKeys = (quotes: PastedQuote[], previous: Draft[] = []): Draft[] =>
    quotes.map((quote) => {
      // 같은 글이 그대로 남은 줄은 체크 상태를 이어받는다
      const kept = previous.find((draft) => draft.text === quote.text);
      return {
        ...quote,
        key: kept?.key ?? nextKey.current++,
        checked: kept?.checked ?? true,
      };
    });

  // 붙여넣는 동안 몇 개로 나뉠지 버튼에 바로 보여 준다
  const previewCount = useMemo(() => splitPastedQuotes(raw).length, [raw]);

  if (drafts === null)
    return (
      <div className='space-y-2 rounded-lg border border-line p-3'>
        <p className='text-sm font-medium'>한꺼번에 붙여넣기</p>
        <Textarea
          value={raw}
          onChange={(event) => setRaw(event.target.value)}
          placeholder={
            '노션 등에 적어 둔 문장을 붙여넣어 주세요.\n\n265\n첫 번째 문장…\n\n270\n두 번째 문장…'
          }
          aria-label='붙여넣을 문장'
          autoFocus
          rows={10}
        />
        <p className='text-xs text-muted-foreground'>
          숫자만 있는 줄은 아래 문장의 쪽수로 읽고, 숫자 줄이 없으면 빈 줄마다
          나눠요. 한 문장만 넣어도 돼요.
        </p>
        <div className='flex justify-end gap-2'>
          <Button type='button' variant='ghost' size='sm' onClick={onDone}>
            취소
          </Button>
          <Button
            type='button'
            size='sm'
            disabled={previewCount === 0}
            onClick={() => setDrafts(withKeys(splitPastedQuotes(raw)))}
          >
            {previewCount > 1 ? `${previewCount}개로 나눠 보기` : '나눠 보기'}
          </Button>
        </div>
      </div>
    );

  const checked = drafts.filter((draft) => draft.checked);
  const overCount = checked.filter(
    (draft) => countQuoteChars(draft.text) > QUOTE_MAX_LENGTH
  ).length;
  const tooMany = checked.length > QUOTE_BATCH_MAX;

  const update = (key: number, patch: Partial<Draft>) =>
    setDrafts((list) =>
      list
        ? list.map((draft) =>
            draft.key === key ? { ...draft, ...patch } : draft
          )
        : list
    );

  const merge = (index: number) => {
    setEditingKey(null);
    setDrafts(withKeys(mergeWithPrevious(drafts, index), drafts));
  };

  /** 고치던 글(text) 그대로 caret 위치(at)에서 가른다 — 고친 내용을 잃지 않게 */
  const split = (index: number, at: number, text: string) => {
    const edited = drafts.map((draft, i) =>
      i === index ? { ...draft, text } : draft
    );
    const next = splitQuoteAt(edited, index, at);
    if (next === edited) {
      toast.info('나눌 자리에 커서를 두고 눌러 주세요.');
      return;
    }
    setEditingKey(null);
    setDrafts(withKeys(next, drafts));
  };

  const handleSave = () =>
    startTransition(async () => {
      const result = await addQuotesAction(
        isbn,
        checked.map((draft) => ({
          text: draft.text,
          page: draft.page === null ? '' : String(draft.page),
        }))
      );
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      // 문장 내용은 보내지 않는다 — 몇 개를 넣었는지만
      trackEvent('quote_save', {
        edit: false,
        from: 'paste',
        count: result.saved ?? checked.length,
      });
      toast.success(`문장 ${result.saved ?? checked.length}개를 간직했어요.`);
      onDone();
      router.refresh();
    });

  return (
    <div className='space-y-3 rounded-lg border border-line p-3'>
      <div className='flex items-center justify-between gap-2'>
        <p className='text-sm font-medium'>문장 {drafts.length}개</p>
        <Button
          type='button'
          variant='ghost'
          size='sm'
          onClick={() => {
            setEditingKey(null);
            setDrafts(null);
          }}
        >
          <ChevronLeft aria-hidden />
          다시 붙여넣기
        </Button>
      </div>

      <ol className='divide-y divide-line'>
        {drafts.map((draft, index) => (
          <PasteDraftItem
            key={draft.key}
            draft={draft}
            editing={editingKey === draft.key}
            canMerge={index > 0}
            onToggle={(value) => update(draft.key, { checked: value })}
            onEdit={() => setEditingKey(draft.key)}
            onEditDone={(text) => {
              const normalized = normalizeQuoteText(text);
              if (normalized) update(draft.key, { text: normalized });
              setEditingKey(null);
            }}
            onPage={(page) => update(draft.key, { page })}
            onMerge={() => merge(index)}
            onSplit={(at, text) => split(index, at, text)}
          />
        ))}
      </ol>

      <p className='text-xs text-muted-foreground'>
        잘못 나뉘었으면 [위와 합치기]·[여기서 나누기]로 바로잡아요. 쪽수가
        없어도 저장돼요.
      </p>
      {tooMany && (
        <p className='text-xs text-destructive' role='alert'>
          한 번에 {QUOTE_BATCH_MAX}개까지 간직할 수 있어요. 나머지는 다음에 넣어
          주세요.
        </p>
      )}

      <div className='flex justify-end gap-2'>
        <Button
          type='button'
          variant='ghost'
          size='sm'
          onClick={onDone}
          disabled={pending}
        >
          취소
        </Button>
        <Button
          type='button'
          size='sm'
          onClick={handleSave}
          disabled={pending || checked.length === 0 || overCount > 0 || tooMany}
        >
          {pending ? '저장 중…' : `${checked.length}개 간직하기`}
        </Button>
      </div>
    </div>
  );
};

type PasteDraftItemProps = {
  draft: Draft;
  editing: boolean;
  canMerge: boolean;
  onToggle: (checked: boolean) => void;
  onEdit: () => void;
  onEditDone: (text: string) => void;
  onPage: (page: number | null) => void;
  onMerge: () => void;
  onSplit: (at: number, text: string) => void;
};

const PasteDraftItem = ({
  draft,
  editing,
  canMerge,
  onToggle,
  onEdit,
  onEditDone,
  onPage,
  onMerge,
  onSplit,
}: PasteDraftItemProps) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(draft.text);
  const [editingPage, setEditingPage] = useState(false);
  const length = countQuoteChars(
    editing ? normalizeQuoteText(text) : draft.text
  );
  const over = length > QUOTE_MAX_LENGTH;

  const commitPage = (value: string) => {
    const digits = value.trim();
    const page = /^\d+$/.test(digits) ? Number(digits) : null;
    onPage(page !== null && page >= 1 && page <= QUOTE_MAX_PAGE ? page : null);
    setEditingPage(false);
  };

  return (
    <li className='flex gap-3 py-3'>
      <input
        type='checkbox'
        checked={draft.checked}
        onChange={(event) => onToggle(event.target.checked)}
        aria-label='이 문장 간직하기'
        className='mt-1 size-4 shrink-0 accent-primary'
      />
      <div className='min-w-0 flex-1 space-y-1.5'>
        {editing ? (
          <Textarea
            ref={textareaRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-label='문장 고치기'
            aria-invalid={over || undefined}
            autoFocus
            rows={5}
          />
        ) : (
          <button
            type='button'
            onClick={onEdit}
            className={`block w-full whitespace-pre-wrap break-keep text-left text-sm ${
              draft.checked
                ? 'text-foreground'
                : 'text-muted-foreground line-through'
            }`}
          >
            {draft.text}
          </button>
        )}

        <div className='flex flex-wrap items-center gap-1.5 text-xs'>
          {editingPage ? (
            <Input
              defaultValue={draft.page ?? ''}
              inputMode='numeric'
              placeholder='쪽수'
              aria-label='쪽수'
              autoFocus
              className='h-7 w-20 text-xs'
              onBlur={(event) => commitPage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  commitPage(event.currentTarget.value);
                }
              }}
            />
          ) : (
            <button
              type='button'
              onClick={() => setEditingPage(true)}
              className={`rounded px-1.5 py-0.5 ${
                draft.page
                  ? 'bg-primary/10 text-primary'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {draft.page ? `p. ${draft.page}` : '쪽수 없음 · 눌러서 적기'}
            </button>
          )}
          <span className={over ? 'text-destructive' : 'text-muted-foreground'}>
            {length}자{over && ` · ${QUOTE_MAX_LENGTH}자까지 넣을 수 있어요`}
          </span>
        </div>

        <div className='flex flex-wrap gap-1'>
          {editing ? (
            <>
              <Button
                type='button'
                variant='outline'
                size='sm'
                className='h-7 text-xs'
                // 버튼을 누르는 순간 입력칸 포커스가 빠지지 않게 — 커서 위치를 읽어야 한다
                onMouseDown={(event) => event.preventDefault()}
                onClick={() =>
                  onSplit(textareaRef.current?.selectionStart ?? 0, text)
                }
              >
                <Scissors aria-hidden />
                여기서 나누기
              </Button>
              <Button
                type='button'
                size='sm'
                className='h-7 text-xs'
                onClick={() => onEditDone(text)}
              >
                고치기 완료
              </Button>
            </>
          ) : (
            canMerge && (
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='h-7 text-xs text-muted-foreground'
                onClick={onMerge}
              >
                <ArrowUpToLine aria-hidden />
                위와 합치기
              </Button>
            )
          )}
        </div>
      </div>
    </li>
  );
};
