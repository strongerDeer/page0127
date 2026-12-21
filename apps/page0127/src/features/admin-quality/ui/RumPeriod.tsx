import type { RumWindow } from '../api/getQualityDashboard';

const utc = (value: string) =>
  new Date(value).toISOString().slice(0, 16).replace('T', ' ');

export const RumPeriod = ({
  rum,
  daily = false,
}: {
  rum: RumWindow | null;
  daily?: boolean;
}) => {
  if (!rum) return null;
  if (!rum.truncated) {
    return (
      <span className='text-xs text-text-subtle'>
        최근 {rum.windowDays}일{daily && ' · UTC'}
      </span>
    );
  }
  const { partial } = rum;
  return (
    <span className='text-xs leading-relaxed text-amber-800'>
      자체 RUM · 최근 수집분만 집계
      {partial && (
        <>
          {' '}
          ({partial.total.toLocaleString('ko-KR')}건 중 최근{' '}
          {partial.included.toLocaleString('ko-KR')}건)
          <br />
          {utc(partial.oldest)} ~ {utc(partial.newest)} UTC
        </>
      )}
    </span>
  );
};
