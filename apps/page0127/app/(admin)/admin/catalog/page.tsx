import Link from 'next/link';

import { BookCover, Button, Input } from '@repo/ui';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import { applyTokenSearch } from '@/shared/lib/tokenSearch';

import { CatalogAddPanel } from '@/features/admin-catalog/ui/CatalogAddPanel';
import { EditorNoteForm } from '@/features/admin-catalog/ui/EditorNoteForm';

const PAGE_SIZE = 20;

type CatalogRow = {
  id: string;
  isbn: string;
  title: string;
  author: string | null;
  publisher: string | null;
  cover_image: string | null;
  editor_note: string | null;
  created_at: string;
};

/**
 * 어드민 "전체 도서" (HJ 2026-12-04) — 승인된 공용 책 목록.
 * ① 서점에서 찾아 전체 도서에 넣기 ② 제목·저자·ISBN 검색 ③ 책마다 "page0127. 에디터" 노트 쓰기.
 * 직접 등록 책의 승인·반려는 "도서 검수"에서 한다(여기는 승인된 책만).
 */
export default async function AdminCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; note?: string }>;
}) {
  await assertAdmin();
  const params = await searchParams;
  const q = (params.q ?? '').trim().slice(0, 200);
  const onlyNoted = params.note === '1';
  const page = Math.max(
    1,
    Math.min(10000, Number.parseInt(params.page ?? '1', 10) || 1)
  );

  let query = createAdminClient()
    .from('global_books')
    .select(
      'id, isbn, title, author, publisher, cover_image, editor_note, created_at',
      { count: 'exact' }
    )
    .eq('review_status', 'approved');
  if (onlyNoted) query = query.not('editor_note', 'is', null);
  query = applyTokenSearch(query, q, ['title', 'author', 'isbn']);
  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) {
    throw new Error(
      '전체 도서를 불러오지 못했습니다. DB 마이그레이션(에디터 노트 열) 적용 여부를 확인해 주세요.'
    );
  }
  const books = (data ?? []) as CatalogRow[];
  const total = count ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (next: number) =>
    `/admin/catalog?${new URLSearchParams({
      ...(q ? { q } : {}),
      ...(onlyNoted ? { note: '1' } : {}),
      page: String(next),
    })}`;

  return (
    <section className='space-y-5'>
      <div>
        <h1 className='text-base font-medium'>전체 도서</h1>
        <p className='mt-2 text-sm text-text-subtle'>
          서점에서 책을 찾아 전체 도서에 넣고, 책마다 &lsquo;page0127.
          에디터&rsquo; 노트를 쓸 수 있어요. 노트는 책 정보 페이지에 리더 기록과
          따로 보여요.
        </p>
      </div>

      <CatalogAddPanel />

      <form className='flex flex-wrap gap-2'>
        <Input
          aria-label='제목·저자·ISBN 검색'
          name='q'
          defaultValue={q}
          placeholder='전체 도서에서 제목·저자·ISBN 검색'
          className='min-w-0 flex-1'
        />
        <label className='flex items-center gap-1.5 text-sm text-text-body'>
          <input
            type='checkbox'
            name='note'
            value='1'
            defaultChecked={onlyNoted}
          />
          노트 있는 책만
        </label>
        <Button>검색</Button>
      </form>

      <p className='text-sm text-text-subtle'>
        {total.toLocaleString('ko-KR')}권 · {page}/{lastPage}페이지
      </p>

      {!books.length && (
        <p className='py-8 text-sm text-text-subtle'>해당하는 책이 없어요.</p>
      )}

      <ul className='space-y-3'>
        {books.map((book) => (
          <li
            key={book.id}
            className='grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-[auto_1fr]'
          >
            <BookCover
              src={book.cover_image}
              title={book.title}
              size='sm'
              decorative
            />
            <div className='min-w-0 space-y-2'>
              <div>
                <h2 className='font-medium'>{book.title}</h2>
                <p className='text-sm text-text-subtle'>
                  {book.author || '저자 미상'} ·{' '}
                  {book.publisher || '출판사 미상'} · {book.isbn}
                </p>
                <Link
                  href={`/books/info/${book.id}`}
                  target='_blank'
                  className='text-xs text-primary underline'
                >
                  책 정보 보기
                </Link>
              </div>
              <EditorNoteForm
                bookId={book.id}
                title={book.title}
                initialNote={book.editor_note}
              />
            </div>
          </li>
        ))}
      </ul>

      {lastPage > 1 && (
        <nav aria-label='페이지' className='flex justify-between text-sm'>
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className='underline'>
              이전
            </Link>
          ) : (
            <span />
          )}
          {page < lastPage && (
            <Link href={pageHref(page + 1)} className='underline'>
              다음
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
