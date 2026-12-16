import { createHash } from 'node:crypto';

import { createAdminClient } from '@/shared/config/supabase/admin';

import { validId } from './moments';
import { isBingoSource, threadCode } from './sources';

export function visitorHash(raw: unknown) {
  return validId(raw)
    ? createHash('sha256')
        .update('reader-bingo:' + raw)
        .digest('hex')
    : null;
}

export async function convertBingoGuest(visitor: string) {
  try {
    const { error } = await createAdminClient().rpc('convert_bingo_guest', {
      p_visitor: visitor,
    });
    if (error) console.error('[bingo] 가입 집계 실패', error.code);
  } catch {
    console.error('[bingo] 가입 집계 실패');
  }
}

export function parseEvent(body: unknown) {
  if (!body || typeof body !== 'object') return null;
  const {
    version,
    selection,
    revision,
    download,
    source = 'other',
    post,
  } = body as Record<string, unknown>;
  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version <= 0 ||
    version > 2147483647 ||
    !isBingoSource(source) ||
    (selection === null
      ? download !== null
      : typeof selection !== 'number' ||
        !Number.isInteger(selection) ||
        selection < 0 ||
        selection > 65535) ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    !(download === null || validId(download))
  )
    return null;
  return {
    version,
    selection,
    revision,
    download,
    source,
    post: source === 'threads' ? threadCode(post) : null,
  };
}
