import { getBookProvider } from '@/shared/api/book-provider';
import { createAnonClient } from '@/shared/config/supabase/anon';

import {
  fromGlobalBookRow,
  fromProviderBook,
} from '@/features/shelf-preview/model/toShelfPick';

import { isRoomTrialIsbn } from '../model/roomTrialPath';

import 'server-only';

export const getRoomTrialPick = async (isbn: unknown) => {
  if (!isRoomTrialIsbn(isbn)) return null;
  const { data } = await createAnonClient()
    .from('global_books')
    .select(
      'isbn,provider_item_id,title,author,publisher,cover_image,spine_image,pub_date,category,source'
    )
    .eq('isbn', isbn)
    .eq('review_status', 'approved')
    .maybeSingle();
  if (data) {
    return fromGlobalBookRow(data, process.env.NEXT_PUBLIC_SUPABASE_URL ?? '');
  }
  if (!/^\d{10}(\d{3})?$/.test(isbn)) return null;
  try {
    const book = await getBookProvider().getByIsbn(isbn);
    return book ? fromProviderBook(book) : null;
  } catch {
    return null;
  }
};
