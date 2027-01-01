'use client';

import { useState } from 'react';

import Link from 'next/link';

import { BookCover } from '@repo/ui';
import { Sparkles } from 'lucide-react';

import {
  CONNECTION_LIMIT,
  type QuoteConnection,
} from '@/entities/quote/model/connection';

type Item = {
  id: string;
  text: string;
  page: number | null;
  isbn: string;
  bookId?: string;
  title: string;
  cover?: string | null;
};
export const QuoteConnectionPanel = ({
  items,
  username,
  saved,
}: {
  items: Item[];
  username: string;
  saved: QuoteConnection | null;
}) => {
  const [result, setResult] = useState<QuoteConnection | null>(saved);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  if (new Set(items.map((i) => i.isbn)).size < 2) return null;
  const connect = async () => {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/quotes/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consent: true }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || '잠시 후 다시 시도해 주세요.');
        return;
      }
      if (
        ![data.first_id, data.second_id].every((id) =>
          items.some((i) => i.id === id)
        )
      ) {
        setError('문장이 달라졌어요. 새로고침 후 확인해 주세요.');
        return;
      }
      setResult(data);
    } catch {
      setError('연결을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <section
      aria-label='문장 연결'
      className='rounded-2xl bg-sunken p-4 sm:p-6'
    >
      <h2 className='flex items-center gap-2 font-bold text-text-strong'>
        <Sparkles className='size-4 text-primary' aria-hidden />
        다른 책에서 만난 문장
      </h2>
      <div aria-live='polite'>
        {result ? (
          result.reason ? (
            <>
              <div className='mt-4 grid gap-4 sm:grid-cols-2'>
                {[result.first_id, result.second_id].map((id) => {
                  const item = items.find((i) => i.id === id);
                  if (!item) return null;
                  const label =
                    item.title + (item.page ? ' · ' + item.page + '쪽' : '');
                  return (
                    <figure
                      key={id}
                      className='flex flex-col justify-between gap-3'
                    >
                      <blockquote className='whitespace-pre-wrap break-words text-sm leading-7 text-text-body'>
                        {item.text}
                      </blockquote>
                      <figcaption className='flex items-center gap-2 text-xs text-text-subtle'>
                        {item.cover && (
                          <span className='w-7 shrink-0'>
                            <BookCover
                              src={item.cover}
                              title={item.title}
                              size='full'
                              decorative
                            />
                          </span>
                        )}
                        {item.bookId ? (
                          <Link
                            href={`/${username}/${item.bookId}#my-quotes`}
                            className='hover:underline'
                          >
                            {label}
                          </Link>
                        ) : (
                          label
                        )}
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
              <p className='mt-4 border-t border-line pt-3 text-sm font-medium leading-6 text-primary'>
                {result.reason}
              </p>
            </>
          ) : (
            <p className='mt-2 text-sm'>
              아직 뚜렷하게 이어지는 문장을 찾지 못했어요. 새 문장을 모은 뒤
              다시 만나 봐요.
            </p>
          )
        ) : (
          <>
            <p className='mt-2 text-sm text-text-body'>
              서로 다른 책에서 닮은 생각을 찾아 한 줄로 이어 드려요.
            </p>
            <p className='mt-1 text-xs leading-5 text-text-subtle'>
              동의하면 최근에 모은 문장 최대 {CONNECTION_LIMIT}개의 본문을
              OpenAI에 보내 분석해요. 새 분석은 월 3회까지 가능해요.{' '}
              <Link href='/privacy' className='underline'>
                자세히 보기
              </Link>
            </p>
            <button
              type='button'
              disabled={loading}
              onClick={connect}
              className='mt-3 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60'
            >
              {loading ? '문장을 잇고 있어요…' : '동의하고 연결 보기'}
            </button>
            {error && <p className='mt-2 text-sm text-destructive'>{error}</p>}
          </>
        )}
      </div>
    </section>
  );
};
