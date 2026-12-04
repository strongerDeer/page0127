'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import {
  BookCover,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui';
import { BookmarkPlus, Check, Target } from 'lucide-react';

import { markLoginStart } from '@/shared/lib/auth/loginStart';

import {
  clearPendingShelf,
  readPendingShelf,
  writePendingShelf,
} from '../model/pendingShelf';
import {
  preferLocalSelection,
  type TransferResult,
} from '../model/resolveTransfer';

/** 상태 칩 문구 — 맛보기는 완독, 일반 담기는 읽고 싶어요 */
const STATUS_LABEL = {
  completed: '완독',
  want_to_read: '읽고 싶어요',
} as const;

/**
 * 이미 로그인된 브라우저에서는 책을 보여 주고 확인받는다. 링크 열기만으로 기록을 쓰지 않는다.
 *
 * 2026-12-04 HJ: 글머리 목록 + 버튼이라 "성의 없어 보인다" → 로그인 화면과 같은 카드에
 * 표지·상태 칩으로 "무엇이 어디에 꽂히는지"를 보여 준다(동작은 그대로).
 */
export const ResumeLogin = ({
  transfer,
  destination,
}: {
  transfer: TransferResult;
  destination: string;
}) => {
  const router = useRouter();
  const [result, setResult] = useState(transfer);
  const [storageFailed, setStorageFailed] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 기존 브라우저의 원본 선택은 마운트 후에 읽는다
    setResult(preferLocalSelection(transfer, readPendingShelf()));
  }, [transfer]);

  const handleContinue = () => {
    if (!result.pending || result.failed > 0) return;
    // 이 화면에서 직접 확인했다 → 지금 고른 것으로 다시 적어 서재에서 또 묻지 않게 한다
    if (!writePendingShelf(result.pending)) {
      setStorageFailed(true);
      return;
    }
    markLoginStart();
    router.replace(destination);
  };
  const pending = result.pending;
  const handleCancel = () => {
    const local = readPendingShelf();
    // 이 선택과 일치하는 보관분만 버린다. 홈으로 간 뒤 자동 담기가 실행되지 않게 한다.
    if (local && preferLocalSelection(transfer, local).pending === local)
      clearPendingShelf();
  };
  const failed = storageFailed || result.failed > 0 || !pending;
  const books = pending?.books ?? [];
  return (
    // 로그인 화면처럼 AppShell 밖 — landmark 를 직접 둔다
    <main className='flex min-h-screen items-center justify-center px-4 py-10'>
      <Card className='w-full max-w-md shadow-none'>
        <CardHeader className='text-center'>
          <span
            aria-hidden='true'
            className='mx-auto flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary'
          >
            <BookmarkPlus className='size-5' />
          </span>
          <CardTitle>
            <h1 className='heading-2'>
              {failed
                ? '선택한 책을 확인해 주세요'
                : '담아 둔 책을 서재에 꽂을까요?'}
            </h1>
          </CardTitle>
          <CardDescription>
            {failed
              ? storageFailed
                ? '브라우저의 저장 공간을 허용한 뒤 다시 시도해 주세요.'
                : '일부 선택을 불러오지 못했어요. 다시 시도하거나 홈에서 책을 확인해 주세요.'
              : '이미 로그인되어 있어요. 아래 내용이 내 서재에 들어가요.'}
          </CardDescription>
        </CardHeader>

        <CardContent className='space-y-5'>
          {failed ? (
            <div role='alert' className='flex flex-col gap-2'>
              <Button
                className='h-12 w-full'
                onClick={() => window.location.reload()}
              >
                다시 시도
              </Button>
              <Button asChild variant='ghost' className='h-11 w-full'>
                <Link href='/' onClick={handleCancel}>
                  홈으로
                </Link>
              </Button>
            </div>
          ) : (
            pending && (
              <>
                {books.length > 0 && (
                  <ul className='max-h-80 space-y-2 overflow-y-auto'>
                    {books.map((book) => (
                      <li
                        key={book.isbn}
                        className='flex items-center gap-3 rounded-xl bg-sunken p-3'
                      >
                        <BookCover
                          src={book.cover_image}
                          title={book.title}
                          size='xs'
                          decorative
                          className='shrink-0'
                        />
                        <div className='min-w-0 flex-1'>
                          <p className='truncate font-medium text-text-strong'>
                            {book.title}
                          </p>
                          {book.author && (
                            <p className='truncate text-xs text-text-subtle'>
                              {book.author}
                            </p>
                          )}
                        </div>
                        <span className='shrink-0 rounded-full border border-line bg-background px-2.5 py-0.5 text-xs text-text-body'>
                          {STATUS_LABEL[book.status ?? 'completed']}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {pending.goal && (
                  <p className='flex items-center gap-2 rounded-xl bg-sunken p-3 text-sm text-text-body'>
                    <Target
                      aria-hidden='true'
                      className='size-4 shrink-0 text-primary'
                    />
                    {pending.goal.year}년 독서 목표{' '}
                    <b className='font-semibold text-text-strong'>
                      {pending.goal.target}권
                    </b>
                  </p>
                )}
                <div className='flex flex-col gap-2'>
                  <Button
                    className='h-12 w-full gap-1.5'
                    onClick={handleContinue}
                  >
                    <Check aria-hidden='true' className='size-4' />내 서재에
                    꽂기
                  </Button>
                  <Button asChild variant='ghost' className='h-11 w-full'>
                    <Link href='/' onClick={handleCancel}>
                      다음에 할게요
                    </Link>
                  </Button>
                </div>
              </>
            )
          )}
        </CardContent>
      </Card>
    </main>
  );
};
