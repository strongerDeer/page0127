import Link from 'next/link';

import { BookOpenCheck, ChevronRight, Lock, Users } from 'lucide-react';

import { fetchAll } from '@/shared/api/fetchAll';
import { createClient } from '@/shared/config/supabase/server';
import { toKstDateKey } from '@/shared/lib/date';

import { toShareViewState } from '@/entities/compatibility/model/share';
import { getQuoteShelf } from '@/entities/quote';
import { attachRecommendationHrefs } from '@/entities/taste-analysis/api/attachRecommendationHrefs';
import { groupRecommendationsByType } from '@/entities/taste-analysis/model/recommendations';

import {
  addQuoteAction,
  saveNoteAction,
  updateQuoteAction,
} from '@/features/book-quote/api/quoteActions';
import { TasteAnalysisResult } from '@/features/taste-analysis/ui/TasteAnalysisResult';

import { BookWishlistButton } from '@/widgets/book/ui/BookWishlistButton';
import { type Annotation, Notebook } from '@/widgets/quote/ui/Notebook';

import type { Book } from '@/entities/book';
import type { LibrarySentenceData } from '@/widgets/library/LibraryView';

type Props = {
  owner: string;
  username: string;
  books: Book[];
  today: string;
  section: 'notes' | 'taste';
  daily: boolean;
  date?: string;
  sentences?: Promise<LibrarySentenceData>;
};

// The route supplies this slot only to the signed-in owner. Queries also run
// under that member's session, never a service role.
export const OwnerSection = async ({
  owner,
  username,
  books,
  today,
  section,
  daily,
  date,
  sentences,
}: Props) => {
  const client = await createClient();
  if (section === 'notes') {
    const [groups, records, annotation] = await Promise.all([
      getQuoteShelf(client, owner),
      sentences,
      fetchAll<Annotation>(
        (from, to) =>
          client
            .from('daily_quote_notes')
            .select('draw_date,note_memo,underline_days')
            .eq('user_id', owner)
            .order('draw_date')
            .range(from, to),
        '문장 메모'
      ),
    ]);
    if (!annotation || !groups)
      return (
        <p role='alert'>
          문장 메모를 불러오지 못했어요. 잠시 후 다시 열어 주세요.
        </p>
      );
    const options = Array.from(
      new Map(
        books
          .filter((b) => b.status !== 'want_to_read' && b.isbn)
          .map(({ isbn, title }) => [isbn, { isbn, title }])
      ).values()
    );
    return (
      <Notebook
        saveNoteAction={saveNoteAction}
        addQuoteAction={addQuoteAction}
        updateQuoteAction={updateQuoteAction}
        groups={groups}
        draws={records?.draws ?? []}
        todaySlot={records?.todaySlot}
        annotations={annotation}
        owner={owner}
        username={username}
        today={today}
        books={options}
        key={String(daily) + (date ?? '')}
        initialDate={date}
        initialDaily={daily}
      />
    );
  }
  const [{ data: analysis, error }, { data: history }, matches] =
    await Promise.all([
      client
        .from('taste_analyses')
        .select('*')
        .eq('user_id', owner)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from('taste_analyses')
        .select('id,personality_type,created_at')
        .eq('user_id', owner)
        .order('created_at', { ascending: false }),
      client
        .from('compatibility_analyses')
        .select(
          'user_id_1,user_id_2,requested_by,shared_at,created_at,compatibility_score'
        )
        .or('user_id_1.eq.' + owner + ',user_id_2.eq.' + owner)
        .order('created_at', { ascending: false }),
    ]);
  const seen = new Set<string>();
  const pairs = (matches.data ?? []).flatMap((m) => {
    const id = m.user_id_1 === owner ? m.user_id_2 : m.user_id_1;
    if (
      seen.has(id) ||
      (m.requested_by && m.requested_by !== owner && !m.shared_at)
    )
      return [];
    seen.add(id);
    return [{ id, m }];
  });
  const people = seen.size
    ? ((
        await client
          .from('profiles')
          .select('id,username,nickname')
          .in('id', [...seen])
      ).data ?? [])
    : [];
  const chemistry = (
    <div className='divide-y divide-line-soft'>
      {pairs.length === 0 ? (
        <p className='py-3 text-sm text-text-body'>
          {matches.error
            ? '궁합을 불러오지 못했어요.'
            : '다른 사람의 서재에서 독서 궁합을 확인해 보세요.'}
        </p>
      ) : (
        pairs.map(({ id, m }) => {
          const person = people.find((p) => p.id === id);
          if (!person?.username) return null;
          const state = toShareViewState(m, owner);
          return (
            <Link
              key={id}
              prefetch={false}
              href={'/' + person.username + '/compatibility'}
              className='flex items-center gap-3 py-4'
            >
              <span className='min-w-0 flex-1'>
                <strong className='block truncate'>
                  {person.nickname || person.username}
                </strong>
                <span className='mt-1 flex flex-wrap items-center gap-2 text-xs text-text-subtle'>
                  {toKstDateKey(new Date(m.created_at))}
                  <span
                    className={
                      'inline-flex items-center gap-1 rounded-full px-2 py-1 ' +
                      (state === 'can-share'
                        ? 'bg-muted'
                        : 'bg-teal-50 text-teal-800')
                    }
                  >
                    {state === 'can-share' ? (
                      <Lock size={12} />
                    ) : (
                      <Users size={12} />
                    )}
                    {state === 'can-share'
                      ? '나만 보기'
                      : state === 'received'
                        ? '받은 결과'
                        : '공유한 결과'}
                  </span>
                </span>
              </span>
              <span
                className='grid size-14 place-items-center rounded-full'
                style={{
                  background:
                    'conic-gradient(#0bb4a1 ' +
                    m.compatibility_score +
                    '%,var(--muted) 0)',
                }}
              >
                <b className='grid size-12 place-items-center rounded-full bg-card text-sm'>
                  {m.compatibility_score}점
                </b>
              </span>
              <ChevronRight size={16} />
            </Link>
          );
        })
      )}
    </div>
  );
  if (error) return <p role='alert'>분석 기록을 불러오지 못했어요.</p>;
  if (!analysis)
    return (
      <>
        <h2 className='text-lg font-bold'>독서 궁합</h2>
        {chemistry}
      </>
    );
  const { data: rows } = await client
    .from('book_recommendations')
    .select('*')
    .eq('taste_analysis_id', analysis.id)
    .order('display_order');
  const recommendations = groupRecommendationsByType(
    await attachRecommendationHrefs(client, rows)
  );
  const actions: Record<string, React.ReactNode> = {};
  for (const b of Object.values(recommendations).flat()) {
    if (!b.isbn) continue;
    const mine = books.find((book) => book.isbn === b.isbn);
    const record = mine
      ? '/' + username + '/' + mine.id + '/edit'
      : '/books/add?' + new URLSearchParams({ isbn: b.isbn, title: b.title });
    actions[b.id] = (
      <div className='mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold text-primary'>
        {b.href && (
          <Link href={b.href} className='inline-flex items-center gap-1'>
            자세히 보기
            <ChevronRight size={14} />
          </Link>
        )}
        <BookWishlistButton
          book={{
            isbn: b.isbn,
            title: b.title,
            provider_item_id: b.provider_item_id,
            author: b.author,
            publisher: b.publisher,
            cover_image: b.cover_image,
            category: null,
            spine_image: null,
            pub_date: null,
            source: 'yes24',
          }}
          viewerId={owner}
          isWishlisted={mine?.status === 'want_to_read'}
          isRecorded={!!mine && mine.status !== 'want_to_read'}
          isUnavailable={false}
        />
        <Link
          className='inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2'
          href={record}
        >
          <BookOpenCheck size={16} />
          {mine?.status === 'completed' ? '기록 수정' : '읽었어요'}
        </Link>
      </div>
    );
  }
  return (
    <TasteAnalysisResult
      embedded
      analysis={{ ...analysis, recommendations }}
      username={username}
      history={history ?? []}
      actions={actions}
      chemistry={chemistry}
    />
  );
};
