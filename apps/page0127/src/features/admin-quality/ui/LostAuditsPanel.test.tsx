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
    expect(groups[0].pages).toEqual(['메인(모바일)', '전체 도서(모바일)']);
  });
});

describe('LostAuditsPanel', () => {
  const blocked = {
    id: 'is-crawlable',
    title: 'Page is blocked from indexing',
    category: 'seo' as const,
    weight: 4.043478260869565,
    items: ['{"source":{"type":"node","lhId":'],
  };
  it('로그인 색인 제외는 두 기기에서 합쳐 설명하고 원래 점수와 진단은 보존한다', () => {
    const login = page('login', [blocked]);
    login.lighthouse.seo = 66;
    const html = renderToStaticMarkup(
      <LostAuditsPanel record={{ ...record([login]), desktopPages: [login] }} />
    );
    expect(html).toContain('로그인 검색 제외 · 의도한 설정');
    expect(html).toContain('로그인(모바일), 로그인(데스크톱)');
    expect(html).toContain('로그인 검색 제외 도움말');
    expect(html).not.toContain('lhId');
    expect(html).not.toContain('4.043');
    expect(login.lighthouse.seo).toBe(66);
    expect(login.lostAudits).toEqual([blocked]);
  });
  it('공개 화면의 동일한 색인 차단이나 로그인 화면의 다른 감점은 확인 대상으로 남긴다', () => {
    const data = record([
      page('login', [blocked, cookies]),
      page('home', [blocked]),
    ]);
    const html = renderToStaticMarkup(<LostAuditsPanel record={data} />);
    expect(html).toContain('메인(모바일)');
    expect(html).toContain('가중치 4.04');
    expect(html).not.toContain('4.043');
    expect(html).not.toContain('lhId');
    expect(html.indexOf('색인 설정을 확인하세요')).toBeLessThan(
      html.indexOf('로그인 검색 제외 · 의도한 설정')
    );
    expect(html).toContain('색인 설정을 확인하세요');
    expect(html).toContain('Uses third-party cookies');
    expect(html).toContain('로그인 검색 제외 도움말');
    expect(groupLostAudits(data).map((g) => g.expected)).toEqual([
      false,
      false,
      true,
    ]);
  });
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
