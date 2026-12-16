'use server';

import { revalidatePath } from 'next/cache';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import {
  normalizeLabel,
  validateLabels,
  validateTitle,
} from '@/entities/reader-bingo/moments';
import { postLabel, threadCode } from '@/entities/reader-bingo/sources';

export async function createThreadPost(value: string) {
  await assertAdmin();
  const label = postLabel(value);
  if (!label)
    return { error: '게시글 이름은 한 줄로 1~48자까지 입력해 주세요.' };
  const { data, error } = await createAdminClient().rpc(
    'create_bingo_thread_post',
    { p_label: label }
  );
  if (error?.code === '23505')
    return {
      error: '이미 사용한 이름이에요. 날짜나 문구를 덧붙여 구분해 주세요.',
    };
  if (error || !threadCode(data))
    return { error: '링크를 만들지 못했어요. 잠시 후 다시 시도해 주세요.' };
  revalidatePath('/admin/bingo');
  return { error: null };
}

export async function publishBingo(
  version: number,
  previousTitle: string,
  title: string,
  labels: string[]
) {
  await assertAdmin();
  const problem = validateTitle(title) ?? validateLabels(labels);
  if (problem) return { error: problem };
  const { data, error } = await createAdminClient().rpc(
    'publish_bingo_edition',
    {
      p_version: version,
      p_previous_title: previousTitle,
      p_title: title.trim(),
      p_labels: labels.map(normalizeLabel),
    }
  );
  if (data === 'conflict' || error?.code === '23505')
    return {
      error: '다른 관리자가 먼저 저장했어요. 새로고침 후 확인해 주세요.',
    };
  if (data === 'unchanged') return { error: '수정한 내용이 없어요.' };
  if (error || data !== 'saved')
    return { error: '저장하지 못했어요. 다시 시도해 주세요.' };
  revalidatePath('/book-bingo');
  revalidatePath('/admin/bingo');
  return { error: null };
}
