import { chromium } from 'playwright';
import { MEMBER_PAGES } from './pages.ts';
import type { Browser, BrowserContext, Page } from 'playwright';
import type { FormFactor, MemberCheck } from './types.ts';

const TRIALS = 3;
const viewports = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1350, height: 940 },
};
type State = Awaited<ReturnType<BrowserContext['storageState']>>;

// 브라우저 컨텍스트 안에서만 체험 로그인한다. 세션, DOM, 오류 원문은 결과물에 남기지 않는다.
async function login(browser: Browser, baseURL: string) {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto('/login?demo=1', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '체험 계정으로 둘러보기' }).click();
    await page.waitForURL('**/demo_reader', { waitUntil: 'domcontentloaded' });
    await page
      .getByText('체험 계정으로 둘러보는 중이에요.', { exact: false })
      .first()
      .waitFor();
    return await context.storageState();
  } finally {
    await context.close();
  }
}

async function nextBatch(page: Page) {
  const list = page.locator('[data-activity-count]').first();
  if (
    !(await list.count()) ||
    (await list.getAttribute('data-activity-end')) === 'true'
  )
    return undefined;
  const count = Number(await list.getAttribute('data-activity-count'));
  const start = Date.now();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForFunction((before) => {
    const el = document.querySelector('[data-activity-count]');
    return (
      Number(el?.getAttribute('data-activity-count')) > before ||
      el?.getAttribute('data-activity-end') === 'true'
    );
  }, count);
  return Date.now() - start;
}

async function sample(
  browser: Browser,
  baseURL: string,
  storageState: State,
  ff: FormFactor,
  target: (typeof MEMBER_PAGES)[number]
) {
  const context = await browser.newContext({
    baseURL,
    storageState,
    viewport: viewports[ff],
    serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const response = await page.goto(target.path, { waitUntil: 'commit' });
    if (!response?.ok() || new URL(response.url()).pathname !== target.path)
      throw new Error('redirect');
    await page.locator(target.selector).first().waitFor({ state: 'visible' });
    const readyMs = await page.evaluate(() => Math.round(performance.now()));
    await page
      .getByText('체험 계정으로 둘러보는 중이에요.', { exact: false })
      .first()
      .waitFor();
    if (new URL(page.url()).pathname !== target.path)
      throw new Error('session');
    let nextMs;
    if (target.name === 'feed') {
      try {
        await page.waitForLoadState('domcontentloaded');
        nextMs = await nextBatch(page);
      } catch {
        return { readyMs, nextFailed: true };
      }
    }
    return { readyMs, nextMs, nextFailed: false };
  } finally {
    await context.close();
  }
}

const middle = (values: number[]) =>
  values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
export async function measureMembers(baseURL: string): Promise<MemberCheck[]> {
  const browser = await chromium.launch({ channel: 'chrome' });
  const rows: MemberCheck[] = [];
  try {
    const state = await login(browser, baseURL).catch(() => null);
    for (const formFactor of ['mobile', 'desktop'] as const) {
      for (const target of MEMBER_PAGES) {
        const times: number[] = [],
          next: number[] = [];
        let nextFailed = false;
        if (state)
          for (let i = 0; i < TRIALS; i++) {
            try {
              const result = await sample(
                browser,
                baseURL,
                state,
                formFactor,
                target
              );
              times.push(result.readyMs);
              if (result.nextFailed) nextFailed = true;
              if ('nextMs' in result && result.nextMs !== undefined)
                next.push(result.nextMs);
            } catch {
              break;
            }
          }
        const row: MemberCheck = {
          name: target.name,
          formFactor,
          samples: times.length,
          ...(!state
            ? { error: 'login' as const }
            : times.length !== TRIALS
              ? { error: 'content' as const }
              : {
                  readyMs: middle(times),
                  ...(nextFailed
                    ? { error: 'next' as const }
                    : next.length === TRIALS
                      ? { nextMs: middle(next) }
                      : {}),
                }),
        };
        rows.push(row);
        console.log(
          '[member]',
          formFactor,
          target.name,
          row.readyMs,
          row.nextMs,
          row.error ?? 'ok'
        );
      }
    }
    return rows;
  } finally {
    await browser.close();
  }
}
