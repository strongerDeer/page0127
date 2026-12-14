import { toKstDateKey } from '@/shared/lib/date';

import type { QualityRecord } from '@repo/quality/types';

const HISTORY_LIMIT = 26;
const BATCH_SIZE = 26;

/** 최신순 원본을 조회해 한국시간 날짜마다 마지막으로 완료된 측정을 고른다. */
export const readMeasurementHistory = async (
  readPage: (from: number, to: number) => Promise<QualityRecord[]>
) => {
  const byDay = new Map<string, QualityRecord>();
  let latest: QualityRecord | null = null;
  let previous: QualityRecord | undefined;

  for (let from = 0; byDay.size < HISTORY_LIMIT; from += BATCH_SIZE) {
    const batch = await readPage(from, from + BATCH_SIZE - 1);
    if (from === 0) {
      latest = batch[0] ?? null;
      // 저장된 회귀 리포트와 같은 두 실행을 비교한다.
      previous = batch[1];
    }

    for (const record of batch) {
      const day = toKstDateKey(new Date(record.timestamp));
      if (!byDay.has(day)) byDay.set(day, record);
      if (byDay.size === HISTORY_LIMIT) break;
    }

    if (batch.length < BATCH_SIZE) break;
  }

  return { latest, previous, records: [...byDay.values()].reverse() };
};
