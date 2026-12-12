import { ShareBars } from './ShareBars';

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
    <div className='min-w-0 space-y-2'>
      <ShareBars
        title='가입자가 처음 들어온 페이지'
        wrapLabels
        caption={`가입 ${number(result.total)}명 · 첫 페이지 기록 ${number(recorded)}명${result.landingPages.length > 5 ? ' · 상위 5곳' : ''}`}
        items={result.landingPages.slice(0, 5).map(({ path, count }) => ({
          key: path,
          label: path,
          page: { path, title: pageTitles?.get(path) },
          value: count,
          display: `${number(count)}명`,
        }))}
        emptyText='이 기간 가입자의 첫 방문 페이지 기록이 없어요.'
      />
      <details className='rounded-lg border border-line'>
        <summary className='cursor-pointer px-4 py-2.5 text-sm font-medium'>
          가입자 유입 채널
        </summary>
        <div className='px-3 pb-3'>
          <ShareBars
            title='가입자가 처음 들어온 길'
            caption='첫 방문 출처 · 운영자, 체험 및 테스트 계정 제외'
            items={result.rows.map((r) => ({
              key: r.channel,
              label: r.channel,
              value: r.count,
              display: `${number(r.count)}명`,
            }))}
            emptyText='이 기간 가입자 없음'
          />
        </div>
      </details>
    </div>
  );
};
