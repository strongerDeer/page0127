import { describe, expect, it } from 'vitest';

import { readStoryPollFunnel, storyPollFunnelRequest } from './storyPollFunnel';

describe('책 이야기 투표 퍼널', () => {
  it('같은 책에서 순서대로 투표를 거쳐 가입하는 경로를 조회한다', () => {
    const request = storyPollFunnelRequest(
      {
        preset: 'custom',
        from: '2026-12-01',
        to: '2026-12-15',
        days: 15,
        includesToday: true,
        label: '12월',
      },
      'christmas-carol'
    );
    const steps = request.funnel.steps.map(
      (step) => step.filterExpression.funnelEventFilter
    );
    expect(request.dateRanges).toEqual([
      { startDate: '2026-12-01', endDate: '2026-12-15' },
    ]);
    expect(request.funnel.isOpenFunnel).toBe(false);
    expect(steps.map((step) => step.eventName)).toEqual([
      'story_poll_view',
      'story_poll_vote',
      'cta_click',
      'login_start',
      'sign_up',
    ]);
    const storyMatch = {
      funnelParameterFilter: {
        eventParameterName: 'story_slug',
        stringFilter: { matchType: 'EXACT', value: 'christmas-carol' },
      },
    };
    expect(steps[0].funnelParameterFilterExpression).toEqual(storyMatch);
    expect(steps[1].funnelParameterFilterExpression).toEqual(storyMatch);
    expect(steps[2].funnelParameterFilterExpression).toEqual({
      andGroup: {
        expressions: [
          storyMatch,
          {
            funnelParameterFilter: {
              eventParameterName: 'location',
              stringFilter: { matchType: 'EXACT', value: 'story_book_record' },
            },
          },
        ],
      },
    });
    expect(request.funnel.steps[0]).not.toHaveProperty(
      'withinDurationFromPriorStep'
    );
    expect(
      request.funnel.steps
        .slice(1)
        .map((step) => step.withinDurationFromPriorStep)
    ).toEqual(['1800s', '1800s', '1800s', '1800s']);
  });

  it('GA 단계 순서대로 인원을 읽고 누락된 단계는 0명으로 집계한다', () => {
    expect(
      readStoryPollFunnel('mosun', {
        dimensionHeaders: [{ name: 'funnelStepName' }],
        metricHeaders: [{ name: 'activeUsers' }],
        rows: [
          {
            dimensionValues: [{ value: '2. voted' }],
            metricValues: [{ value: '3' }],
          },
          {
            dimensionValues: [{ value: '1. viewed' }],
            metricValues: [{ value: '5' }],
          },
        ],
      })
    ).toEqual({
      slug: 'mosun',
      users: {
        viewed: 5,
        voted: 3,
        openedBook: 0,
        startedLogin: 0,
        signedUp: 0,
      },
    });
    expect(readStoryPollFunnel('honmono').users.viewed).toBe(0);
  });
});
