'use server';

import { refresh } from 'next/cache';

import { createClient } from '@/shared/config/supabase/server';
import {
  DEMO_READ_ONLY_MESSAGE,
  isDemoUser,
} from '@/shared/lib/demo/demoAccount';

export async function setRecommendationExcluded(
  id: string,
  hide: boolean
): Promise<{ ok: boolean; message?: string }> {
  if (
    typeof id !== 'string' ||
    typeof hide !== 'boolean' ||
    !/^[0-9a-f-]{36}$/i.test(id)
  )
    return { ok: false };
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { ok: false };
  if (isDemoUser(user)) return { ok: false, message: DEMO_READ_ONLY_MESSAGE };
  const table = 'taste_recommendation_exclusions';
  if (hide) {
    const { data: book, error } = await client
      .from('book_recommendations')
      .select('isbn,title,author')
      .eq('id', id)
      .maybeSingle();
    if (error || !book) return { ok: false };
    const { error: save } = await client
      .from(table)
      .insert({ isbn: book.isbn, title: book.title, author: book.author });
    if (save && save.code !== '23505') return { ok: false };
  } else {
    const { error } = await client
      .from(table)
      .delete()
      .eq('user_id', user.id)
      .eq('id', id);
    if (error) return { ok: false };
  }
  refresh();
  return { ok: true };
}
