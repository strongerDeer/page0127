import { setTimeout as delay } from 'node:timers/promises';
import { chromium, devices } from 'playwright';
import { MEMBER_PAGES, ROOM_PAGES } from './pages.ts';
import type { Browser, BrowserContext, Page, Request } from 'playwright';
import type { FormFactor, MemberCheck } from './types.ts';

const TRIALS = 3;
const viewports = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1350, height: 940 },
};
type State = Awaited<ReturnType<BrowserContext['storageState']>>;
type Target = (typeof MEMBER_PAGES | typeof ROOM_PAGES)[number];
const ROOM_IMAGE_WINDOW_MS = 3000;

class PrivateRoomContent extends Error {}

function observeRoomImages(page: Page) {
  const requests = new Map<
    Request,
    Promise<{ bytes: number; failed: boolean }> | null
  >();
  page.on('request', (request) => {
    if (request.resourceType() === 'image') requests.set(request, null);
  });
  page.on('requestfailed', (request) => {
    if (requests.has(request))
      requests.set(request, Promise.resolve({ bytes: 0, failed: true }));
  });
  page.on('requestfinished', (request) => {
    if (!requests.has(request)) return;
    requests.set(
      request,
      (async () => {
        const response = await request.response();
        const { responseHeadersSize, responseBodySize } = await request.sizes();
        return {
          bytes: responseHeadersSize + responseBodySize,
          failed: !response || response.status() >= 400,
        };
      })().catch(() => ({ bytes: 0, failed: true }))
    );
  });
  return async () => {
    await delay(ROOM_IMAGE_WINDOW_MS);
    const finished = [...requests.values()].filter((entry) => entry !== null);
    const pending = requests.size - finished.length;
    const results = await Promise.all(finished);
    return {
      transferKb: Math.round(
        results.reduce((sum, row) => sum + row.bytes, 0) / 1024
      ),
      failed: results.filter((row) => row.failed).length,
      pending,
    };
  };
}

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
  storageState: State | undefined,
  ff: FormFactor,
  target: Target,
  path: string,
  privateMarker: string | undefined
) {
  const room = 'guest' in target;
  const mobile = room && ff === 'mobile';
  const context = await browser.newContext({
    baseURL,
    storageState,
    viewport: viewports[ff],
    serviceWorkers: 'block',
    ...(mobile && {
      userAgent: devices['Pixel 7'].userAgent,
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: devices['Pixel 7'].deviceScaleFactor,
    }),
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const readRoomImages = room ? observeRoomImages(page) : undefined;
    const response = await page.goto(path, { waitUntil: 'commit' });
    if (!response?.ok() || new URL(response.url()).pathname !== path)
      throw new Error('redirect');
    await page.locator(target.selector).first().waitFor({ state: 'visible' });
    const readyMs = await page.evaluate(async (waitForPaint) => {
      if (waitForPaint)
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );
      return Math.round(performance.now());
    }, room);
    if (storageState && !room)
      await page
        .getByText('체험 계정으로 둘러보는 중이에요.', { exact: false })
        .first()
        .waitFor();
    const roomImages = await readRoomImages?.();
    if (new URL(page.url()).pathname !== path) throw new Error('session');
    // 합성 테스트 값만 메모리에서 검사한다. 응답 원문과 표식은 로그·리포트에 쓰지 않는다.
    if (
      privateMarker &&
      ((await response.text()).includes(privateMarker) ||
        (await page.content()).includes(privateMarker))
    ) {
      throw new PrivateRoomContent();
    }
    if (roomImages) return { readyMs, roomImages, nextFailed: false };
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
    const fixtureUsername =
      process.env.QUALITY_PUBLIC_ROOM_FIXTURE_USERNAME?.trim();
    const privateMarker =
      process.env.QUALITY_PUBLIC_ROOM_PRIVATE_MARKER?.trim();
    const publicRoomPath =
      fixtureUsername &&
      /^[\w-]{3,32}$/.test(fixtureUsername) &&
      fixtureUsername !== 'demo_reader' &&
      privateMarker &&
      /^[\w-]{12,80}$/.test(privateMarker)
        ? `/${fixtureUsername}/room`
        : null;
    for (const formFactor of ['mobile', 'desktop'] as const) {
      for (const target of [...MEMBER_PAGES, ...ROOM_PAGES]) {
        const guest = 'guest' in target && target.guest;
        const canMeasure = guest || state !== null;
        const path = guest ? publicRoomPath : target.path;
        const times: number[] = [],
          next: number[] = [];
        const images: NonNullable<MemberCheck['roomImages']>[] = [];
        let nextFailed = false;
        let privacyFailed = false;
        if (canMeasure && path)
          for (let i = 0; i < TRIALS; i++) {
            try {
              const result = await sample(
                browser,
                baseURL,
                guest ? undefined : (state ?? undefined),
                formFactor,
                target,
                path,
                guest ? privateMarker : undefined
              );
              times.push(result.readyMs);
              if ('roomImages' in result && result.roomImages)
                images.push(result.roomImages);
              if (result.nextFailed) nextFailed = true;
              if ('nextMs' in result && result.nextMs !== undefined)
                next.push(result.nextMs);
            } catch (error) {
              privacyFailed = error instanceof PrivateRoomContent;
              break;
            }
          }
        const row: MemberCheck = {
          name: target.name,
          formFactor,
          samples: times.length,
          ...(!path
            ? { error: 'fixture' as const }
            : privacyFailed
              ? { error: 'privacy' as const }
              : !canMeasure
                ? { error: 'login' as const }
                : times.length !== TRIALS
                  ? { error: 'content' as const }
                  : {
                      readyMs: middle(times),
                      ...(images.length === TRIALS && {
                        roomImages: {
                          transferKb: middle(
                            images.map((image) => image.transferKb)
                          ),
                          failed: Math.max(
                            ...images.map((image) => image.failed)
                          ),
                          pending: Math.max(
                            ...images.map((image) => image.pending)
                          ),
                        },
                      }),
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
          row.roomImages,
          row.error ?? 'ok'
        );
      }
    }
    return rows;
  } finally {
    await browser.close();
  }
}
