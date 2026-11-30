import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { groupLostAudits, LostAuditsPanel } from './LostAuditsPanel';

import type { PageMetrics, QualityRecord } from '@repo/quality/types';

const page = (
  name: string,
  lostAudits?: PageMetrics['lostAudits']
): PageMetrics => ({
  name,
  url: `https://x/${name}`,
  lighthouse: {
    performance: 90,
    accessibility: 100,
    bestPractices: 73,
    seo: 100,
  },
  cwv: { lcp: 0, cls: 0, tbt: 0, fcp: 0, si: 0 },
  lostAudits,
});

const cookies = {
  id: 'third-party-cookies',
  category: 'bestPractices' as const,
  weight: 5,
  title: 'Uses third-party cookies',
  items: ['MUID · https://c.bing.com/c.gif'],
};
const consoleErr = {
  ...cookies,
  id: 'errors-in-console',
  weight: 1,
  title: 'Console errors',
};

const record = (pages: PageMetrics[]) =>
  ({ pages }) as unknown as QualityRecord;

describe('groupLostAudits', () => {
  it('같은 감사는 한 줄로 묶고 페이지를 모은다, 가중치 큰 순', () => {
    const groups = groupLostAudits(
      record([page('home', [consoleErr, cookies]), page('library', [cookies])])
    );
    expect(groups.map((g) => g.audit.id)).toEqual([
      'third-party-cookies',
      'errors-in-console',
    ]);
    expect(groups[0].pages).toEqual(['home(모바일)', 'library(모바일)']);
  });
});

describe('LostAuditsPanel', () => {
  it('필드가 없는 옛 레코드면 패널을 숨긴다', () => {
    const html = renderToStaticMarkup(
      <LostAuditsPanel record={record([page('home')])} />
    );
    expect(html).toBe('');
  });

  it('모든 측정에서 깎인 감사는 "전체 N개 측정 모두"로 보여 준다', () => {
    const html = renderToStaticMarkup(
      <LostAuditsPanel
        record={record([page('home', [cookies]), page('library', [cookies])])}
      />
    );
    expect(html).toContain('Uses third-party cookies');
    expect(html).toContain('전체 2개 측정 모두');
    expect(html).toContain('MUID · https://c.bing.com/c.gif');
  });

  it('감점이 없으면 없다고 말한다', () => {
    const html = renderToStaticMarkup(
      <LostAuditsPanel record={record([page('home', [])])} />
    );
    expect(html).toContain('감점된 항목이 없어요.');
  });
});
