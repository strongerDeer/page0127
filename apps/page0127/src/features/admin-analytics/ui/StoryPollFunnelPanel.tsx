import { AdminPageLink } from '@/shared/ui/AdminPageLink';

import { storyPath } from '@/entities/story/model/paths';

import {
  STORY_POLL_FUNNEL_STEP_MINUTES,
  STORY_POLL_FUNNEL_STEPS,
} from '../lib/storyPollFunnel';
import { SetupNotice } from './SetupNotice';

import type { getStoryPollFunnels } from '../api/getStoryPollFunnels';

const formatNumber = new Intl.NumberFormat('ko-KR');
const formatRate = new Intl.NumberFormat('ko-KR', {
  style: 'percent',
  maximumFractionDigits: 1,
});

export const StoryPollFunnelPanel = ({
  result,
  pageTitles,
}: {
  result: Awaited<ReturnType<typeof getStoryPollFunnels>>;
  pageTitles: ReadonlyMap<string, string>;
}) => {
  if (result.status === 'unconfigured')
    return <SetupNotice source='GA4' missing={result.missing} />;
  if (result.status === 'error') {
    return (
      <p className='text-sm text-text-subtle'>
        GA4 투표 퍼널을 불러오지 못했어요.
      </p>
    );
  }

  return (
    <div className='space-y-3'>
      <p className='text-sm text-text-subtle'>
        선택한 기간에 투표 화면을 본 사용자가 각 단계를 순서대로 진행한
        인원이에요. 다음 단계는 이전 단계 후 {STORY_POLL_FUNNEL_STEP_MINUTES}분
        이내에 진행한 경우를 집계해요.
      </p>
      {result.funnels.every(({ users }) => !users.viewed) && (
        <p className='text-sm text-text-subtle'>
          선택한 기간에 집계된 투표 화면 노출이 없어요.
        </p>
      )}
      <div className='overflow-x-auto'>
        <table className='w-full whitespace-nowrap text-sm tabular-nums'>
          <caption className='sr-only'>
            책 이야기별 투표와 가입 단계 사용자 수
          </caption>
          <thead className='text-text-subtle'>
            <tr className='border-b border-line'>
              <th scope='col' className='px-2 py-2 text-start font-medium'>
                책 이야기
              </th>
              {STORY_POLL_FUNNEL_STEPS.map(({ key, label }) => (
                <th
                  scope='col'
                  key={key}
                  className='px-2 py-2 text-end font-medium'
                >
                  {label}
                </th>
              ))}
              <th scope='col' className='px-2 py-2 text-end font-medium'>
                노출 대비 투표율
              </th>
            </tr>
          </thead>
          <tbody>
            {result.funnels.map(({ slug, users }) => {
              const path = storyPath(slug);
              return (
                <tr key={slug} className='border-b border-line last:border-0'>
                  <th
                    scope='row'
                    className='max-w-64 px-2 py-2 text-start font-normal'
                  >
                    <AdminPageLink
                      path={path}
                      title={pageTitles.get(path)}
                      showPath={false}
                    />
                  </th>
                  {STORY_POLL_FUNNEL_STEPS.map(({ key }) => (
                    <td key={key} className='px-2 py-2 text-end'>
                      {formatNumber.format(users[key])}
                    </td>
                  ))}
                  <td className='px-2 py-2 text-end font-medium'>
                    {users.viewed
                      ? formatRate.format(users.voted / users.viewed)
                      : '–'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
