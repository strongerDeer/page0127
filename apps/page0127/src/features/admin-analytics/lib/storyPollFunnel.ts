import { STORY_BOOK_CTA_LOCATION } from '@/shared/lib/analytics/trackEvent';

import type { GaRow } from './ga4Reports';
import type { DateRange } from '@/shared/lib/admin/dateRange';

export const STORY_POLL_FUNNEL_STEP_MINUTES = 30;

export const STORY_POLL_FUNNEL_STEPS = [
  { key: 'viewed', eventName: 'story_poll_view', label: '투표 화면 노출' },
  { key: 'voted', eventName: 'story_poll_vote', label: '투표 완료' },
  { key: 'openedBook', eventName: 'cta_click', label: '책 정보 클릭' },
  { key: 'startedLogin', eventName: 'login_start', label: '로그인 시작' },
  { key: 'signedUp', eventName: 'sign_up', label: '가입 완료' },
] as const;

type FunnelStep = (typeof STORY_POLL_FUNNEL_STEPS)[number];
type StepUsers = Record<FunnelStep['key'], number>;
type FunnelVisualization = {
  dimensionHeaders?: { name: string }[];
  metricHeaders?: { name: string }[];
  rows?: GaRow[];
};

export type StoryPollFunnel = { slug: string; users: StepUsers };

const exactParameter = (eventParameterName: string, value: string) => ({
  funnelParameterFilter: {
    eventParameterName,
    stringFilter: { matchType: 'EXACT', value },
  },
});

function pollEventFilter({ key, eventName }: FunnelStep, slug: string) {
  const story = exactParameter('story_slug', slug);
  switch (key) {
    case 'viewed':
    case 'voted':
      return { eventName, funnelParameterFilterExpression: story };
    case 'openedBook':
      return {
        eventName,
        funnelParameterFilterExpression: {
          andGroup: {
            expressions: [
              story,
              exactParameter('location', STORY_BOOK_CTA_LOCATION),
            ],
          },
        },
      };
    default:
      return { eventName };
  }
}

export function storyPollFunnelRequest(range: DateRange, slug: string) {
  return {
    dateRanges: [{ startDate: range.from, endDate: range.to }],
    funnel: {
      isOpenFunnel: false,
      steps: STORY_POLL_FUNNEL_STEPS.map((step, index) => ({
        name: step.key,
        ...(index === 0
          ? {}
          : {
              withinDurationFromPriorStep: `${STORY_POLL_FUNNEL_STEP_MINUTES * 60}s`,
            }),
        filterExpression: { funnelEventFilter: pollEventFilter(step, slug) },
      })),
    },
  };
}

export function readStoryPollFunnel(
  slug: string,
  visualization?: FunnelVisualization
): StoryPollFunnel {
  const {
    dimensionHeaders = [],
    metricHeaders = [],
    rows = [],
  } = visualization ?? {};
  const stepIndex = dimensionHeaders.findIndex(
    ({ name }) => name === 'funnelStepName'
  );
  const usersIndex = metricHeaders.findIndex(
    ({ name }) => name === 'activeUsers'
  );
  if (rows.length && (stepIndex === -1 || usersIndex === -1)) {
    throw new Error('GA4 투표 퍼널에서 단계 또는 사용자 수를 찾지 못했어요.');
  }
  const countByStep = new Map(
    rows.map(
      (row) =>
        [
          row.dimensionValues?.[stepIndex]?.value,
          Number(row.metricValues?.[usersIndex]?.value ?? 0),
        ] as const
    )
  );
  const users = Object.fromEntries(
    STORY_POLL_FUNNEL_STEPS.map(({ key }, index) => [
      key,
      countByStep.get(`${index + 1}. ${key}`) ?? 0,
    ])
  ) as StepUsers;
  return { slug, users };
}
