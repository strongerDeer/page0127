'use server';

import { refresh, revalidatePath } from 'next/cache';

import { getBookProvider } from '@/shared/api/book-provider';
import { createAdminClient } from '@/shared/config/supabase/admin';
import { createAnonClient } from '@/shared/config/supabase/anon';
import { createClient } from '@/shared/config/supabase/server';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';
import { applyTokenSearch } from '@/shared/lib/tokenSearch';

import { catalogVisibilityFilter } from '@/entities/book/api/catalogVisibility';
import { tryProviderCatalog } from '@/entities/book/api/ensureProviderCatalog';
import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';

import {
  alreadyRecommended,
  buildRecommendationPlan,
  getOriginalRecommendation,
  relatedRecommendationSaves,
} from '../model/recommendedShelf';
import { RECOMMENDATIONS_OG_PATH } from '../model/recommendedShelfView';
import { readRecommendationSnapshot } from './getRecommendedCatalog';

type CatalogChoice = { catalogId: string } | { isbn: string };

type EditChoice =
  | { kind: 'hide' }
  | ({ kind: 'add' } & CatalogChoice)
  | ({ kind: 'replace'; slot: number } & CatalogChoice);

type EditionSearchResult = {
  id: string | null;
  title: string;
  author: string | null;
  isbn: string;
  publisher: string | null;
  pub_date: string | null;
  cover_image: string | null;
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isbnPattern = /^(?:\d{13}|\d{9}[\dXx])$/;
const notAllowed = '공식 서재 주인만 추천 책을 편집할 수 있어요.';
const conflict = '다른 곳에서 목록을 바꿨어요. 최신 목록을 다시 열어 주세요.';

const isOfficialOwner = async () => {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user || isDemoUser(user)) return false;
  const { data } = await client
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .eq('username', OFFICIAL_USERNAME)
    .maybeSingle();
  return Boolean(data);
};

const approvedCatalog = () =>
  createAnonClient()
    .from('global_books')
    .select(
      'id,title,author,isbn,publisher,pub_date,cover_image,source,provider_item_id'
    )
    .eq('review_status', 'approved')
    .or(catalogVisibilityFilter());

export const searchRecommendationEditions = async (
  term: string
): Promise<{ editions: EditionSearchResult[]; error?: string }> => {
  if (typeof term !== 'string' || !term.trim() || term.length > 120) {
    return { editions: [], error: '제목이나 ISBN을 입력해 주세요.' };
  }
  try {
    if (!(await isOfficialOwner())) return { editions: [], error: notAllowed };
    const query = term.trim();
    const isbn = query.replace(/[\s-]/g, '');
    const queryBuilder = approvedCatalog();
    const exactIsbn = isbnPattern.test(isbn);
    const search = exactIsbn
      ? queryBuilder.eq('isbn', isbn)
      : applyTokenSearch(queryBuilder, query, ['title']);
    const { data } = await search
      .order('title')
      .order('isbn')
      .limit(30)
      .throwOnError();
    if (data.length || !exactIsbn) return { editions: data };

    // Public shelf editions that have not yet been catalogued can be found by ISBN.
    const providerBook = await getBookProvider().getByIsbn(isbn);
    return {
      editions: providerBook
        ? [
            {
              id: null,
              isbn: providerBook.isbn,
              title: providerBook.title,
              author: providerBook.author,
              publisher: providerBook.publisher,
              pub_date: providerBook.pubDate,
              cover_image: providerBook.coverImage,
            },
          ]
        : [],
    };
  } catch (error) {
    console.warn('추천 도서 판본 검색 실패:', error);
    return { editions: [], error: '판본을 찾지 못했어요. 다시 시도해 주세요.' };
  }
};

const lookupChoice = async (choice: CatalogChoice) => {
  const catalog = approvedCatalog();
  if ('catalogId' in choice) {
    const { data } = await catalog
      .eq('id', choice.catalogId)
      .maybeSingle()
      .throwOnError();
    return data;
  }
  if (!(await tryProviderCatalog(choice.isbn, { withSpine: true })))
    return null;
  const { data } = await catalog
    .eq('isbn', choice.isbn)
    .maybeSingle()
    .throwOnError();
  return data;
};

export const editOfficialRecommendation = async (
  id: string,
  revision: number,
  choice: EditChoice
): Promise<{ error?: string }> => {
  if (
    typeof id !== 'string' ||
    !Number.isSafeInteger(revision) ||
    !choice ||
    (choice.kind !== 'hide' &&
      ((choice.kind !== 'replace' && choice.kind !== 'add') ||
        (choice.kind === 'replace' && !Number.isSafeInteger(choice.slot)) ||
        ('catalogId' in choice
          ? typeof choice.catalogId !== 'string' || !uuid.test(choice.catalogId)
          : typeof choice.isbn !== 'string' || !isbnPattern.test(choice.isbn))))
  ) {
    return { error: '올바른 추천 책과 판본을 선택해 주세요.' };
  }
  try {
    if (!(await isOfficialOwner())) return { error: notAllowed };
    const snapshot = await readRecommendationSnapshot();
    if (snapshot.revision !== revision) return { error: conflict };

    const plan = buildRecommendationPlan(snapshot.wishlist, snapshot.edits);
    const next = { ...snapshot.edits };
    if (choice.kind === 'add') {
      const data = await lookupChoice(choice);
      if (!data)
        return { error: '공개 도서 목록에 있는 판본을 선택해 주세요.' };
      const book = {
        title: data.title,
        editions: [
          {
            catalogId: data.id,
            yes24ItemId: data.source === 'yes24' ? data.provider_item_id : null,
          },
        ],
      };
      if (alreadyRecommended(book, plan))
        return { error: '이미 추천 목록에 있는 책이에요.' };
      next['added-' + crypto.randomUUID()] = {
        addition: { book, at: new Date().toISOString() },
      };
    } else {
      const entry = plan.find((book) => book.id === id);
      const original = getOriginalRecommendation(
        id,
        snapshot.wishlist,
        snapshot.edits
      );
      if (!entry || !original) return { error: conflict };
      const previous = snapshot.edits[id];

      if (choice.kind === 'hide') {
        next[id] = {
          ...previous,
          hidden: true,
          blockedSaves: relatedRecommendationSaves(
            entry,
            original,
            snapshot.wishlist
          ),
        };
      } else {
        const editions = entry.editions ?? [];
        if (choice.slot < 0 || choice.slot >= Math.max(editions.length, 1)) {
          return { error: '다시 바꿀 권을 선택해 주세요.' };
        }
        const data = await lookupChoice(choice);
        if (!data)
          return { error: '공개 도서 목록에 있는 판본을 선택해 주세요.' };
        if (editions[choice.slot]?.catalogId === data.id) return {};

        const alreadyOnShelf = plan.some((book) =>
          book.editions?.some(
            ({ catalogId }, index) =>
              catalogId === data.id && (book.id !== id || index !== choice.slot)
          )
        );
        if (alreadyOnShelf)
          return { error: '이미 추천 목록에 있는 판본이에요.' };
        next[id] = {
          ...previous,
          editions: { ...previous?.editions, [choice.slot]: data.id },
        };
      }
    }

    const { data } = await createAdminClient()
      .from('official_recommendation_state')
      .update({ edits: next, revision: revision + 1 })
      .eq('singleton', true)
      .eq('revision', revision)
      .select('revision')
      .maybeSingle()
      .throwOnError();
    if (!data) return { error: conflict };

    revalidatePath(RECOMMENDATIONS_OG_PATH);
    refresh();
    return {};
  } catch (error) {
    console.warn('공식 추천 책 편집 실패:', error);
    return { error: '추천 목록을 바꾸지 못했어요. 다시 시도해 주세요.' };
  }
};
