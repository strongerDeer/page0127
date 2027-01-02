import { ctaLocationLabel, toLoginPromptClicks } from '../lib/gaEvents';
import { AcquisitionCard } from './AcquisitionCard';

import type { CtaLocationRow, EventRow, PeriodPair } from '../lib/gaEvents';
import type { SignupProgress } from '../lib/signupProgress';
import type { DateRange } from '@/shared/lib/admin/dateRange';

type EventFunnelPanelProps = {
  range: DateRange;
  previous: DateRange;
  comparable: boolean;
  excludesToday: boolean;
  events: EventRow[];
  ctaLocations: CtaLocationRow[] | null;
  dbSignups: PeriodPair | null;
  progress: { current: SignupProgress; previous: SignupProgress } | null;
};

const n = (v: number) => v.toLocaleString('ko-KR');

export const LoginPromptPanel = ({
  rows,
  range,
}: {
  rows: CtaLocationRow[] | null;
  range: DateRange;
}) => (
  <AcquisitionCard
    kind='button'
    caption={`안내 버튼 클릭 수 · ${range.label}`}
    emptyText={
      rows === null
        ? '버튼별 클릭을 불러오지 못했어요.'
        : '이 기간에 기록된 클릭이 없어요.'
    }
    items={toLoginPromptClicks(rows ?? []).map(
      ({ location, label, count }) => ({
        key: location,
        label,
        count: `${n(count)}회`,
      })
    )}
  />
);

const delta = (pair: PeriodPair) => {
  const change = pair.current - pair.previous;
  return change === 0
    ? '0명'
    : `${change > 0 ? '+' : '−'}${n(Math.abs(change))}명`;
};

const Amount = ({ users, count }: { users: number; count?: number }) => (
  <>
    <span className='block font-medium'>{n(users)}명</span>
    {count !== undefined && (
      <span className='block text-text-subtle'>{n(count)}회</span>
    )}
  </>
);

const SavedProgress = ({
  period,
  data,
}: {
  period: string;
  data: SignupProgress;
}) => (
  <div className='rounded-lg bg-primary/5 p-3'>
    <h4 className='text-xs text-text-subtle'>{period}</h4>
    <dl className='mt-2 space-y-1 text-sm'>
      <div className='flex justify-between gap-2'>
        <dt>신규 가입 완료</dt>
        <dd className='font-semibold'>{n(data.completed)}명</dd>
      </div>
      <div className='flex flex-wrap justify-between gap-2'>
        <dt>그중 첫 책 저장</dt>
        <dd className='font-semibold'>
          {data.firstBook === null ? '조회 불가' : n(data.firstBook) + '명'}
        </dd>
      </div>
    </dl>
  </div>
);

export const EventFunnelPanel = ({
  range,
  previous,
  comparable,
  excludesToday,
  events,
  ctaLocations,
  dbSignups,
  progress,
}: EventFunnelPanelProps) => {
  const active = events.filter(
    ({ count, users }) =>
      count.current > 0 ||
      count.previous > 0 ||
      users.current > 0 ||
      users.previous > 0
  );
  return (
    <div className='space-y-3'>
      <section className='rounded-lg border border-line p-3 sm:p-4'>
        <h3 className='text-sm font-medium'>가입 완료부터 첫 책까지 · DB</h3>
        <p className='mt-1 text-xs text-text-subtle'>
          한국 시간 기준으로 가입 설정을 마친 회원 중 같은 기간에 첫 책을 저장한
          사람을 한 번씩 세요. 운영자·체험·테스트 계정은 제외해요.
        </p>
        {progress ? (
          <div className='my-3 grid gap-2 sm:grid-cols-2'>
            <SavedProgress
              period={'이번 ' + range.label}
              data={progress.current}
            />
            <SavedProgress
              period={'앞 기간 ' + previous.label}
              data={progress.previous}
            />
          </div>
        ) : (
          <p className='my-3 text-sm'>가입 기록을 불러오지 못했어요.</p>
        )}
        <p className='text-xs text-text-subtle'>
          읽고 싶어요도 포함해 현재 남은 가장 이른 책 기록을 확인해요. 삭제한
          기록은 빠지고, 과거 일괄 처리된 가입일은 실제와 다를 수 있어요.
        </p>
      </section>
      <section className='rounded-lg border border-line p-3 sm:p-4'>
        <h3 className='text-sm font-medium'>행동별 사용자와 횟수 · GA4</h3>
        <p className='mt-1 text-xs text-text-subtle'>
          이번 {range.label} · 앞 기간 {previous.label}
          {excludesToday && ' · 두 기간 모두 집계 완료일 기준'}
        </p>
        <p className='mt-2 text-xs text-text-subtle'>
          소셜 시작은 체험 버튼을 빼고, 가입 화면 진입은 탭에서 처음 열었을 때
          세요. 가입 절차로 이동에는 미완료 회원의 재시도가 포함돼요. 인증
          전에는 테스트 사용자를 구별하지 못할 수 있어요.
        </p>
        <p className='mt-1 text-xs text-text-subtle'>
          각 행의 사용자는 서로 다를 수 있어요. 탭 종료·차단 등으로 결과가
          빠져도 실패로 계산하지 않아요. 새 분류는 배포 후부터 수집하며 이전
          기간의 0은 미수집일 수 있어요.
        </p>
        {active.length === 0 && !dbSignups ? (
          <p className='mt-3 text-xs text-text-subtle'>
            두 기간에 집계된 행동이 없어요.
          </p>
        ) : (
          <table className='mt-2 w-full table-fixed text-xs'>
            <thead className='border-b border-line text-text-subtle'>
              <tr>
                <th scope='col' className='py-2 text-left font-medium'>
                  행동
                </th>
                <th
                  scope='col'
                  className='w-12 py-2 text-right font-medium sm:w-24'
                >
                  이번
                </th>
                <th
                  scope='col'
                  className='w-12 py-2 text-right font-medium sm:w-24'
                >
                  앞 기간
                </th>
                {comparable && (
                  <th
                    scope='col'
                    className='w-12 py-2 text-right font-medium sm:w-24'
                  >
                    인원 차이
                  </th>
                )}
              </tr>
            </thead>
            <tbody className='divide-y divide-line'>
              {dbSignups && (
                <tr>
                  <th scope='row' className='py-2 pr-2 text-left font-semibold'>
                    프로필 생성{' '}
                    <span className='font-normal text-text-subtle'>DB</span>
                  </th>
                  <td className='py-2 text-right tabular-nums'>
                    <Amount users={dbSignups.current} />
                  </td>
                  <td className='py-2 text-right tabular-nums'>
                    <Amount users={dbSignups.previous} />
                  </td>
                  {comparable && (
                    <td className='py-2 text-right tabular-nums'>
                      {delta(dbSignups)}
                    </td>
                  )}
                </tr>
              )}
              {active.map((event) => (
                <tr key={event.name}>
                  <th
                    scope='row'
                    title={event.name}
                    className='py-2 pr-2 text-left font-medium'
                  >
                    {event.label}
                  </th>
                  <td className='py-2 text-right tabular-nums'>
                    <Amount
                      users={event.users.current}
                      count={event.count.current}
                    />
                  </td>
                  <td className='py-2 text-right tabular-nums'>
                    <Amount
                      users={event.users.previous}
                      count={event.count.previous}
                    />
                  </td>
                  {comparable && (
                    <td className='py-2 text-right tabular-nums'>
                      {delta(event.users)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className='rounded-lg border border-line p-3'>
        <h3 className='mb-2 text-sm font-medium'>버튼·배너 클릭 비교</h3>
        {ctaLocations === null ? (
          <p className='text-xs text-text-subtle'>
            버튼별 클릭 기록을 불러오지 못했어요.
          </p>
        ) : ctaLocations.length === 0 ? (
          <p className='text-xs text-text-subtle'>
            두 기간에 기록된 클릭이 없어요.
          </p>
        ) : (
          <ul className='divide-y divide-line'>
            {ctaLocations
              .filter(({ count }) => count.current > 0 || count.previous > 0)
              .map(({ location, count }) => (
                <li
                  key={location}
                  className='flex items-baseline justify-between gap-2 py-2 text-xs'
                >
                  <span title={location} className='min-w-0 wrap-anywhere'>
                    {ctaLocationLabel(location)}
                  </span>
                  <span className='shrink-0 tabular-nums'>
                    이번 {n(count.current)}회 · 앞 기간 {n(count.previous)}회
                  </span>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
};
