'use client';

import { useState, useTransition } from 'react';

import { useRouter } from 'next/navigation';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Textarea,
} from '@repo/ui';
import {
  ClipboardPaste,
  Download,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { markLibraryChanged } from '@/shared/lib/libraryRevision';
import { RECORD_SURFACE_CLASS } from '@/shared/ui/recordSurface';

import {
  countQuoteChars,
  normalizeQuoteText,
  QUOTE_MAX_LENGTH,
} from '@/entities/quote';

import { ShareSheetButton } from '@/features/share';

import {
  addQuoteAction,
  deleteQuoteAction,
  updateQuoteAction,
} from '../api/quoteActions';
import { QuotePasteForm } from './QuotePasteForm';

import type { BookQuote } from '@/entities/quote';

type BookQuotesSectionProps = {
  /** 문장은 기록(books.id)이 아니라 내 계정 + ISBN 에 붙는다 — 회독해도 한곳에 모인다 */
  isbn: string;
  quotes: BookQuote[];
  /** 문장 카드 이미지 주소를 만든다 — /{username}/{bookId}/quote-story/{quoteId} */
  username: string;
  bookId: string;
};

/** 문장 카드 이미지를 그리는 동안의 문구 */
const QUOTE_STORY_LOADING = {
  title: '문장 카드를 그리고 있어요',
  wait: '문장을 옮겨 적는 중…',
  slow: '표지를 받아 오는 중이에요. 조금만 기다려 주세요.',
};

/**
 * 책 상세 "내가 모은 문장" (Client Component) — 주인에게만 그린다.
 *
 * 페이지(서버)가 주인일 때만 문장을 조회해 넘기고, DB RLS 도 본인 행만 연다.
 * 그래서 이 컴포넌트는 "방문자면 숨기기"를 따로 하지 않는다 — 데이터가 오지 않으니까.
 *
 * + 문장 추가 → 입력칸이 열리고, 저장하면 목록 끝에 하나씩 쌓인다.
 * 저장 뒤 router.refresh() 로 서버 컴포넌트를 다시 그려 목록을 DB 와 맞춘다.
 */
export const BookQuotesSection = ({
  isbn,
  quotes,
  username,
  bookId,
}: BookQuotesSectionProps) => {
  const [adding, setAdding] = useState(false);
  // 노션 등에 모아 둔 문장을 한 칸에 붙여넣어 한꺼번에 간직한다(QuotePasteForm)
  const [pasting, setPasting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    // 문장 서랍의 표지를 누르면 여기로 바로 내려온다(#my-quotes)
    <Card
      id='my-quotes'
      className={`mt-6 scroll-mt-20 ${RECORD_SURFACE_CLASS}`}
    >
      <CardHeader className='flex flex-row items-center justify-between gap-3 space-y-0'>
        <CardTitle className='flex items-baseline gap-2'>
          내가 모은 문장
          {quotes.length > 0 && (
            <span className='text-sm font-normal text-muted-foreground'>
              {quotes.length}
            </span>
          )}
        </CardTitle>
        <span className='inline-flex items-center gap-1 text-xs text-muted-foreground'>
          <Lock className='size-3' aria-hidden />
          나만 보여요
        </span>
      </CardHeader>

      <CardContent className='space-y-4'>
        {quotes.length === 0 && !adding && !pasting && (
          <p className='text-sm text-muted-foreground'>
            마음에 남은 문장을 한 줄씩 적어 두세요.
          </p>
        )}

        {quotes.length > 0 && (
          <ul className='space-y-4'>
            {quotes.map((quote) =>
              editingId === quote.id ? (
                <li key={quote.id}>
                  <QuoteForm
                    initial={quote}
                    onDone={() => setEditingId(null)}
                    submit={(form) => {
                      form.set('id', quote.id);
                      return updateQuoteAction(form);
                    }}
                    successMessage='문장을 수정했어요.'
                  />
                </li>
              ) : (
                <QuoteItem
                  key={quote.id}
                  quote={quote}
                  imagePath={`/${username}/${bookId}/quote-story/${quote.id}`}
                  onEdit={() => {
                    setAdding(false);
                    setPasting(false);
                    setEditingId(quote.id);
                  }}
                />
              )
            )}
          </ul>
        )}

        {adding ? (
          <QuoteForm
            onDone={() => setAdding(false)}
            submit={(form) => {
              form.set('isbn', isbn);
              return addQuoteAction(form);
            }}
            successMessage='문장을 간직했어요.'
          />
        ) : pasting ? (
          <QuotePasteForm isbn={isbn} onDone={() => setPasting(false)} />
        ) : (
          <div className='flex flex-wrap gap-2'>
            <Button
              variant='outline'
              size='sm'
              onClick={() => {
                setEditingId(null);
                setAdding(true);
              }}
            >
              <Plus aria-hidden />
              문장 추가
            </Button>
            <Button
              variant='outline'
              size='sm'
              onClick={() => {
                setEditingId(null);
                setPasting(true);
              }}
            >
              <ClipboardPaste aria-hidden />
              한꺼번에 붙여넣기
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

type QuoteItemProps = {
  quote: BookQuote;
  /** 이 문장의 카드 이미지 주소 */
  imagePath: string;
  onEdit: () => void;
};

const QuoteItem = ({ quote, imagePath, onEdit }: QuoteItemProps) => {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleDelete = () =>
    startTransition(async () => {
      const result = await deleteQuoteAction(quote.id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success('문장을 삭제했어요.');
      markLibraryChanged();
      router.refresh();
    });

  return (
    <li className='border-l-2 border-line pl-4'>
      {/* 문장은 왼쪽에 끊김 없이 흐르고, 할 일(저장·수정·삭제)은 오른쪽 ⋯ 하나로 접는다 */}
      <div className='flex items-start gap-2'>
        <div className='min-w-0 flex-1'>
          <blockquote className='whitespace-pre-wrap break-keep text-foreground'>
            {quote.text}
          </blockquote>
          {quote.page && (
            <p className='mt-1 text-xs text-muted-foreground'>
              p. {quote.page}
            </p>
          )}
        </div>

        {/* 주인은 ⋯ 메뉴에서 문장 카드 이미지를 저장할 수 있다. */}
        <ShareSheetButton
          location='quote'
          imagePath={imagePath}
          fileName={`page0127-quote-${quote.id.slice(0, 8)}.png`}
          title='책 속 한 문장'
          sheetTitle='문장 카드 이미지 저장'
          description='스토리·게시물에 올리기 좋은 문장 카드예요.'
          loadingMessages={QUOTE_STORY_LOADING}
          downloadOnly
          renderTrigger={(openShare) => (
            // modal={false}: 메뉴를 닫으며 곧바로 다이얼로그를 열 때
            // 메뉴의 포커스 잠금·pointer-events 잠금이 다이얼로그와 겹쳐 화면이 안 눌리는 일을 막는다
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant='ghost'
                  size='icon-sm'
                  aria-label='문장 더보기'
                  disabled={pending}
                  className='-mr-2 shrink-0 text-muted-foreground max-sm:size-11'
                >
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align='end'>
                <DropdownMenuItem
                  aria-haspopup='dialog'
                  className='max-sm:h-11'
                  onSelect={openShare}
                >
                  <Download aria-hidden />
                  문장 카드 이미지 저장
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onEdit}>
                  <Pencil aria-hidden />
                  수정
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant='destructive'
                  onSelect={() => setConfirming(true)}
                >
                  <Trash2 aria-hidden />
                  삭제
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>이 문장을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              삭제한 문장은 되돌릴 수 없어요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction variant='destructive' onClick={handleDelete}>
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
};

type QuoteFormProps = {
  initial?: BookQuote;
  submit: (form: FormData) => Promise<{ ok: boolean; message?: string }>;
  onDone: () => void;
  successMessage: string;
};

const QuoteForm = ({
  initial,
  submit,
  onDone,
  successMessage,
}: QuoteFormProps) => {
  const router = useRouter();
  const [text, setText] = useState(initial?.text ?? '');
  const [pending, startTransition] = useTransition();

  // 서버와 같은 기준(정리한 뒤 코드 포인트 수)으로 센다 — 카운터와 서버 판정이 어긋나지 않게
  const length = countQuoteChars(normalizeQuoteText(text));
  const over = length > QUOTE_MAX_LENGTH;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await submit(form);
      if (!result.ok) {
        toast.error(result.message ?? '다시 시도해 주세요.');
        return;
      }
      // 문장 내용은 보내지 않는다 — 새로 남겼는지 고쳤는지만
      trackEvent('quote_save', {
        edit: initial !== undefined,
        from: 'book',
      });
      toast.success(successMessage);
      onDone();
      markLibraryChanged();
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit} className='space-y-2'>
      <Textarea
        name='text'
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder='마음에 남은 문장을 적어 주세요'
        aria-label='문장'
        aria-invalid={over || undefined}
        autoFocus
        rows={3}
      />
      <div className='flex flex-wrap items-center gap-2'>
        <Input
          name='page'
          defaultValue={initial?.page ?? ''}
          inputMode='numeric'
          placeholder='쪽수 (선택)'
          aria-label='쪽수'
          className='h-8 w-28'
        />
        <span
          className={`text-xs ${over ? 'text-destructive' : 'text-muted-foreground'}`}
          aria-live='polite'
        >
          {length}/{QUOTE_MAX_LENGTH}
        </span>
        <div className='ml-auto flex gap-2'>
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
            type='submit'
            size='sm'
            disabled={pending || over || length === 0}
          >
            {pending ? '저장 중…' : '저장'}
          </Button>
        </div>
      </div>
    </form>
  );
};
