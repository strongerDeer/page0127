'use server';

import { revalidatePath } from 'next/cache';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import { isValidIsbn13 } from '@/shared/lib/isbn';

export async function setMapProduction(formData: FormData) {
  await assertAdmin();
  const isbn = String(formData.get('isbn') ?? '');
  const status = formData.get('status');
  if (!isValidIsbn13(isbn) || (status !== 'making' && status !== 'requested'))
    throw new Error('신청 정보를 확인해 주세요.');
  const client = createAdminClient();
  const { error } =
    status === 'making'
      ? await client
          .from('story_map_productions')
          .upsert({ isbn }, { onConflict: 'isbn', ignoreDuplicates: true })
      : await client.from('story_map_productions').delete().eq('isbn', isbn);
  if (error) throw new Error('제작 상태를 변경하지 못했어요.');
  revalidatePath('/admin/stories');
}
