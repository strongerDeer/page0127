import Link from 'next/link';

import { groupTasteHistory } from '@/entities/taste-analysis/model/groupTasteHistory';
import { getPersonalityColor } from '@/entities/taste-analysis/model/personalityTypes';

import type { TasteAnalysisSummary } from '@/entities/taste-analysis/types';

type TasteHistoryTrailProps = {
  /** 최신순 */
  history: Pick<
    TasteAnalysisSummary,
    'id' | 'personality_type' | 'created_at'
  >[];
  /** 지금 보고 있는 회차 — 그 뱃지·줄을 진하게 */
  currentId: string;
};

// 서버(UTC)와 브라우저(KST)가 같은 글자를 그리도록 한국 시간으로 고정한다
const seoulParts = (iso: string) => {
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(iso));
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
};

/**
 * 묶음의 기간 — "7월", "7월~11월", 해를 넘기면 "2025년 12월~2026년 1월".
 * 예전엔 시작한 달만 적어서, 7월에 시작해 11월까지 이어진 묶음도 "7월"로 보였다(2026-11-29 HJ).
 */
export const formatRunPeriod = (startedAt: string, endedAt: string) => {
  const start = seoulParts(startedAt);
  const end = seoulParts(endedAt);
  if (start.year !== end.year)
    return `${start.year}년 ${start.month}월~${end.year}년 ${end.month}월`;
  if (start.month !== end.month) return `${start.month}월~${end.month}월`;
  return `${start.month}월`;
};

const formatDay = (iso: string) => {
  const { month, day } = seoulParts(iso);
  return `${month}월 ${day}일`;
};

/**
 * 취향의 변화 + 분석 기록 — 분석 상세 화면 전용.
 *
 * 위: 같은 성향이 연달아 나오면 한 뱃지 + ×N (groupTasteHistory) — 한눈에 보는 "변화".
 * 아래: 회차 전부를 날짜와 함께 한 줄씩, 기본은 접어 둔다.
 *   뱃지는 묶음의 최신 회차로만 이어져서, ×6 이면 앞의 5회는 들어갈 길이 없었다(2026-11-29 HJ A안).
 *   요약(뱃지)과 상세(목록)를 같은 데이터로 함께 보여 준다.
 * 회차가 하나뿐이면 아무것도 그리지 않고, 성향이 한 가지뿐이면 뱃지 없이 기록만 보인다.
 */
export const TasteHistoryTrail = ({
  history,
  currentId,
}: TasteHistoryTrailProps) => {
  if (history.length < 2) return null;
  const runs = groupTasteHistory(history);

  // 지금 회차가 속한 묶음 = 그 회차 시각 이전에 시작한 마지막 묶음 (runs 는 오래된 → 최신)
  const current = history.find((item) => item.id === currentId);
  const currentIndex = current
    ? runs.findLastIndex((run) => run.startedAt <= current.created_at)
    : -1;

  return (
    <div>
      {runs.length > 1 && (
        <>
          <p className='mb-2 text-sm text-text-subtle'>취향의 변화</p>
          <ol className='flex flex-wrap items-center gap-1.5 text-sm'>
            {runs.map((run, index) => {
              const isCurrent = index === currentIndex;
              return (
                <li
                  key={run.latestId}
                  className='inline-flex items-center gap-1.5'
                >
                  {index > 0 && (
                    <span aria-hidden className='text-text-subtle'>
                      →
                    </span>
                  )}
                  <Link
                    href={`/dashboard/taste-analysis/${run.latestId}`}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-colors ${
                      isCurrent
                        ? 'border-line-strong bg-card font-medium text-text-strong'
                        : 'border-line-soft bg-sunken text-text-body hover:border-line-strong'
                    }`}
                  >
                    <span
                      aria-hidden
                      className='size-2 shrink-0 rounded-full'
                      style={{
                        backgroundColor: getPersonalityColor(
                          run.personalityType
                        ),
                      }}
                    />
                    {run.personalityType}
                    {run.count > 1 && ` ×${run.count}`}
                    <span className='whitespace-nowrap text-xs text-text-subtle'>
                      {formatRunPeriod(run.startedAt, run.endedAt)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
      )}

      {/* JS 없이 동작하는 접기 — 8줄이 늘 펼쳐져 있으면 근거 책이 너무 밀려난다 */}
      <details className={runs.length > 1 ? 'mt-3' : undefined}>
        <summary className='cursor-pointer text-sm text-text-subtle hover:text-text-strong'>
          분석 기록 {history.length}회 보기
        </summary>
        <ol className='mt-2 divide-y divide-line-soft rounded-lg border border-line-soft'>
          {history.map((item) => {
            const isCurrent = item.id === currentId;
            return (
              <li key={item.id}>
                <Link
                  href={`/dashboard/taste-analysis/${item.id}`}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 py-2 text-sm transition-colors ${
                    isCurrent
                      ? 'bg-sunken font-medium text-text-strong'
                      : 'text-text-body hover:bg-sunken'
                  }`}
                >
                  <span className='w-14 shrink-0 text-xs text-text-subtle'>
                    {formatDay(item.created_at)}
                  </span>
                  <span
                    aria-hidden
                    className='size-2 shrink-0 rounded-full'
                    style={{
                      backgroundColor: getPersonalityColor(
                        item.personality_type
                      ),
                    }}
                  />
                  <span className='min-w-0 flex-1'>
                    {item.personality_type}
                  </span>
                  {isCurrent ? (
                    <span className='shrink-0 text-xs text-primary'>지금</span>
                  ) : (
                    <span aria-hidden className='shrink-0 text-text-subtle'>
                      ›
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      </details>
    </div>
  );
};
