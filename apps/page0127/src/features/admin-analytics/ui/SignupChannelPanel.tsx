import { Globe } from 'lucide-react';

import { AdminPageLink } from '@/shared/ui/AdminPageLink';

import { AcquisitionCard } from './AcquisitionCard';
import { trafficSourceBrands } from './trafficSourceBrands';

import type { SignupChannelsResult } from '../api/getSignupChannels';

const number = (value: number) => value.toLocaleString('ko-KR');

/**
 * "가입한 사람은 어디서 왔나?" — GA(방문)가 아니라 우리 DB 의 실제 가입자 기준.
 * 기록은 2026-11-24 배포부터라 그 전 가입자는 '기록 없음'으로 맨 아래에 모인다.
 */
export const SignupChannelPanel = ({
  result,
  pageTitles,
}: {
  result: SignupChannelsResult;
  pageTitles?: ReadonlyMap<string, string>;
}) => {
  if (result.status === 'error') {
    return (
      <p className='rounded-lg border border-line p-4 text-sm text-text-subtle'>
        가입 출처를 불러오지 못했습니다. (가입 0명과는 다른 상태입니다 — DB
        마이그레이션 적용 여부와 서버 로그를 확인하세요.)
      </p>
    );
  }
  const recorded = result.landingPages.reduce((sum, row) => sum + row.count, 0);
  return (
    <div className='grid min-w-0 gap-3 sm:grid-cols-2'>
      <AcquisitionCard
        kind='page'
        caption={`가입 ${number(result.total)}명 중 첫 페이지 기록 ${number(recorded)}명${result.landingPages.length > 5 ? ' · 상위 5곳' : ''}`}
        items={result.landingPages.slice(0, 5).map(({ path, count }) => ({
          key: path,
          label: <AdminPageLink path={path} title={pageTitles?.get(path)} />,
          count: `${number(count)}명`,
        }))}
        emptyText='이 기간 가입자의 첫 방문 페이지 기록이 없어요.'
      />
      <AcquisitionCard
        kind='channel'
        caption='실제 가입자의 첫 방문 출처'
        items={result.rows.map(({ channel, count }) => {
          const brand = trafficSourceBrands[channel];
          return {
            key: channel,
            label: (
              <span className='flex items-center gap-1.5'>
                {brand ? (
                  <svg
                    aria-hidden
                    viewBox='0 0 24 24'
                    className='size-3.5 shrink-0'
                    fill={brand.fill}
                  >
                    <path d={brand.path} />
                  </svg>
                ) : (
                  <Globe
                    aria-hidden
                    className='size-3.5 shrink-0 text-text-subtle'
                  />
                )}
                {channel}
              </span>
            ),
            count: `${number(count)}명`,
          };
        })}
        emptyText='이 기간 가입자 없음'
      />
    </div>
  );
};
