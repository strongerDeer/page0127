import { describe, expect, it } from 'vitest';

import {
  assertMeasurable,
  extractEnvironment,
  extractLostAudits,
  extractRealVitals,
  LIGHTHOUSE_UA_TOKEN,
  lighthouseUserAgent,
  median,
  mergeLostAudits,
  summarizeAuditItem,
} from './lighthouse';

it('색인 차단 근거에서 긴 DOM 정보 대신 메타 태그를 기록한다', () => {
  const snippet = '<meta name="robots" content="noindex, follow">';
  expect(summarizeAuditItem({ source: { type: 'node', snippet } })).toBe(snippet);
});

describe('assertMeasurable', () => {
  it('정상 결과(runtimeError 없음)는 통과한다', () => {
    expect(() => assertMeasurable({}, 'https://x/ok')).not.toThrow();
  });

  it('404 문서는 0점으로 저장하지 않고 던진다 — 코드와 URL을 메시지에 남긴다', () => {
    expect(() =>
      assertMeasurable(
        {
          runtimeError: {
            code: 'ERRORED_DOCUMENT_REQUEST',
            message:
              'Lighthouse was unable to reliably load the page (Status code: 404)',
          },
        },
        'https://x/dreamfulbud'
      )
    ).toThrow(/ERRORED_DOCUMENT_REQUEST.*https:\/\/x\/dreamfulbud/);
  });
});

describe('median', () => {
  it('빈 배열은 0', () => {
    expect(median([])).toBe(0);
  });

  it('단일 표본은 그 값', () => {
    expect(median([42])).toBe(42);
  });

  it('홀수 표본은 가운데 값', () => {
    expect(median([3, 1, 2])).toBe(2);
  });

  it('짝수 표본은 두 가운데의 평균(반올림)', () => {
    expect(median([1, 2, 3, 4])).toBe(3); // (2+3)/2 = 2.5 → 3
  });

  it('LCP 노이즈(11.6/37.9/17.6s)에서 극단 38s에 휘둘리지 않는다', () => {
    expect(median([11600, 37900, 17600])).toBe(17600);
  });
});

describe('extractEnvironment', () => {
  it('헤드리스 UA 에서도 Chrome 버전을 꺼내고, 러너 이미지를 함께 남긴다', () => {
    const env = extractEnvironment(
      {
        lighthouseVersion: '13.5.0',
        environment: {
          hostUserAgent:
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/154.0.8037.57 Safari/537.36',
          benchmarkIndex: 1532.4,
        },
      },
      '20260927.320.1'
    );
    expect(env).toEqual({
      chromeVersion: '154.0.8037.57',
      lighthouseVersion: '13.5.0',
      runnerImage: '20260927.320.1',
      benchmarkIndex: 1532,
    });
  });

  it('정보가 없으면 unknown/local 로 남긴다 — 빈 문자열로 "같음" 판정되지 않게', () => {
    expect(extractEnvironment({}, undefined)).toEqual({
      chromeVersion: 'unknown',
      lighthouseVersion: 'unknown',
      runnerImage: 'local',
      benchmarkIndex: 0,
    });
  });
});

describe('extractRealVitals', () => {
  it('LCP·FCP numericValue를 반올림해 꺼낸다', () => {
    expect(
      extractRealVitals({
        audits: {
          'largest-contentful-paint': { numericValue: 2485.4 },
          'first-contentful-paint': { numericValue: 2001.6 },
        },
      })
    ).toEqual({ lcp: 2485, fcp: 2002 });
  });

  it('audit이 없으면 0', () => {
    expect(extractRealVitals({ audits: {} })).toEqual({ lcp: 0, fcp: 0 });
  });
});

describe('extractLostAudits', () => {
  const lhr = {
    categories: {
      'best-practices': {
        auditRefs: [
          { id: 'errors-in-console', weight: 1 },
          { id: 'third-party-cookies', weight: 5 },
          { id: 'csp-xss', weight: 0 },
          { id: 'doctype', weight: 1 },
          { id: 'geolocation-on-start', weight: 1 },
        ],
      },
      seo: { auditRefs: [{ id: 'is-crawlable', weight: 4.04 }] },
    },
    audits: {
      'errors-in-console': {
        score: 0,
        title: 'Browser errors were logged to the console',
        details: {
          items: [
            {
              source: 'other',
              description:
                "Loading the script 'https://ssl.pstatic.net/x.js' violates CSP",
              sourceLocation: { url: 'https://wcs.pstatic.net/wcslog.js' },
            },
          ],
        },
      },
      'third-party-cookies': {
        score: 0,
        title: 'Uses third-party cookies',
        details: { items: [{ name: 'MUID', url: 'https://c.bing.com/c.gif' }] },
      },
      'csp-xss': { score: 0, title: 'CSP' }, // 가중치 0 — 점수에 안 들어감
      doctype: { score: 1, title: 'Has a doctype' },
      'geolocation-on-start': { score: null, title: 'n/a' },
      'is-crawlable': { score: 1, title: 'crawlable' },
    },
  };

  it('가중치가 있고 만점이 아닌 감사만 남긴다', () => {
    const lost = extractLostAudits(lhr);
    expect(lost.map((a) => a.id)).toEqual([
      'errors-in-console',
      'third-party-cookies',
    ]);
    expect(lost[0]).toMatchObject({ category: 'bestPractices', weight: 1 });
  });

  it('항목은 원인 문구와 URL 로 줄인다', () => {
    const [consoleErr, cookies] = extractLostAudits(lhr);
    expect(consoleErr.items[0]).toContain('violates CSP');
    expect(consoleErr.items[0]).toContain('wcslog.js');
    expect(cookies.items[0]).toBe('MUID · https://c.bing.com/c.gif');
  });
});

describe('mergeLostAudits', () => {
  const a = (id: string, weight: number) => ({
    id,
    category: 'bestPractices' as const,
    weight,
    title: id,
    items: [id],
  });

  it('표본 중 한 번이라도 깎이면 남기고, 가중치 큰 순으로 정렬한다', () => {
    const merged = mergeLostAudits([
      [a('errors-in-console', 1)],
      [a('errors-in-console', 1), a('deprecations', 5)],
    ]);
    expect(merged.map((m) => m.id)).toEqual([
      'deprecations',
      'errors-in-console',
    ]);
  });
});

describe('summarizeAuditItem', () => {
  it('아는 칸이 없으면 JSON 앞부분을 쓴다', () => {
    expect(summarizeAuditItem({ foo: 1 })).toBe('{"foo":1}');
  });
});

describe('lighthouseUserAgent', () => {
  // 앱 next.config 의 htmlLimitedBots 에 있는 이름 — 이게 있어야 meta 가 <head> 에 실린다
  const htmlLimitedBots = /Chrome-Lighthouse/i;

  it('모바일·데스크탑 UA 모두 Chrome-Lighthouse 로 끝나 봇 목록에 걸린다', () => {
    for (const ff of ['mobile', 'desktop'] as const) {
      const ua = lighthouseUserAgent(ff);
      expect(ua.endsWith(LIGHTHOUSE_UA_TOKEN)).toBe(true);
      expect(htmlLimitedBots.test(ua)).toBe(true);
    }
  });

  it('폼팩터에 맞는 기기 UA 를 쓴다', () => {
    expect(lighthouseUserAgent('mobile')).toContain('Mobile');
    expect(lighthouseUserAgent('desktop')).not.toContain('Mobile');
  });

  it('이름을 두 번 붙이지 않는다', () => {
    const ua = lighthouseUserAgent('mobile');
    expect(ua.split(LIGHTHOUSE_UA_TOKEN)).toHaveLength(2);
  });
});
