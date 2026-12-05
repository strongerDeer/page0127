/**
 * 내 문장이 돌아온 날 결과 카드의 한 줄 — "10월 12일에 적어 둔 문장이에요 · 54일 전"
 *
 * 날짜는 한국 시간으로 센다(뽑기 날짜 todayKey 도 KST). 서버·브라우저 시간대와 무관하게
 * UTC 시각에 9시간을 더해 날짜만 뗀다. 해가 다르면 연도까지 붙인다.
 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const kstDateKey = (iso: string) =>
  new Date(new Date(iso).getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);

export const myQuoteNote = (writtenAt: string, todayKey: string): string => {
  const written = kstDateKey(writtenAt);
  const [y, m, d] = written.split('-').map(Number);
  const sameYear = written.slice(0, 4) === todayKey.slice(0, 4);
  const date = `${sameYear ? '' : `${y}년 `}${m}월 ${d}일`;
  const days = Math.round(
    (Date.parse(`${todayKey}T00:00:00Z`) - Date.parse(`${written}T00:00:00Z`)) /
      DAY_MS
  );
  return days > 0
    ? `${date}에 적어 둔 문장이에요 · ${days}일 전`
    : `${date}에 적어 둔 문장이에요`;
};
