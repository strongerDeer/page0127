import { loadEnvConfig } from '@next/env';
import { expect, test as base } from '@playwright/test';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

type Reader = { admin: SupabaseClient; id: string; username: string };

/** 로컬 DB에만 생성하고 테스트 후 정리하는 임시 독자. */
const test = base.extend<{ reader: Reader }>({
  reader: async ({ context, baseURL }, runTest) => {
    loadEnvConfig(process.cwd());
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !anonKey || !serviceKey || !baseURL) {
      throw new Error('로컬 E2E에 필요한 Supabase 환경 변수가 없습니다.');
    }
    const isLoopback = (value: string) =>
      ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(value).hostname);
    if (!isLoopback(url) || !isLoopback(baseURL)) {
      throw new Error('임시 계정 테스트는 로컬 앱과 로컬 DB에서만 실행합니다.');
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const username = `qa_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
    const email = `${username}@example.test`;
    const password = randomUUID();
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (created.error) throw created.error;
    const id = created.data.user.id;

    try {
      const profile = await admin.from('profiles').upsert({
        id,
        username,
        nickname: '오픈점검',
        onboarded_at: new Date().toISOString(),
      });
      if (profile.error) throw profile.error;

      let cookies: { name: string; value: string }[] = [];
      const auth = createServerClient(url, anonKey, {
        cookies: {
          getAll: () => cookies,
          setAll: (next) => {
            cookies = next;
          },
        },
      });
      const signedIn = await auth.auth.signInWithPassword({ email, password });
      if (signedIn.error) throw signedIn.error;
      await context.addCookies(
        cookies.map(({ name, value }) => ({
          name,
          value,
          url: baseURL,
          sameSite: 'Lax' as const,
        }))
      );
      await context.setExtraHTTPHeaders({ 'x-forwarded-for': username });
      await runTest({ admin, id, username });
    } finally {
      const removed = await admin.auth.admin.deleteUser(id);
      if (removed.error) throw removed.error;
    }
  },
});

// CSS 문자열 대신 실제 표면·선택·레이아웃을 확인한다. 임시 독자는 fixture가 정리한다.
test('디자인 점검: 페이지 공통 폭과 흰색 면 및 모바일 보기 전환', async ({
  page,
  reader,
}, testInfo) => {
  test.setTimeout(150_000);
  const year = new Date().getUTCFullYear();
  const bookId = randomUUID();
  const books = await reader.admin.from('books').insert([
    {
      id: bookId,
      user_id: reader.id,
      isbn: randomUUID(),
      title: '디자인 점검 완독 책',
      author: '점검 저자',
      status: 'completed',
      completed_date: `${year}-10-01`,
      rating: 4,
      is_public: true,
    },
    {
      id: randomUUID(),
      user_id: reader.id,
      isbn: randomUUID(),
      title: '디자인 점검 읽는 책',
      status: 'reading',
      start_date: `${year}-10-20`,
      is_public: true,
    },
  ]);
  if (books.error) throw books.error;
  const notifications = await reader.admin.from('notifications').insert(
    // 오래된 로컬 스키마에서도 실행 가능. 전체 6종은 Storybook에서 별도 검증한다.
    (['follow', 'comment', 'like'] as const).map((type, index) => ({
      user_id: reader.id,
      actor_id: reader.id,
      type,
      target_id: bookId,
      target_type: 'book',
      is_read: index % 2 === 1,
      message: null,
    }))
  );
  if (notifications.error) throw notifications.error;
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  for (const width of [1920, 1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const [name, path, heading] of [
      ['library', `/${reader.username}`, '의 서재'],
      ['notifications', '/notifications', '알림'],
      ['feed', '/feed', '라운지'],
      ['search', '/search', '리더 찾기'],
      ['settings', '/settings', '설정'],
      ['badges', `/${reader.username}/badges`, '배지 책장'],
      ['all-books', '/books/all', '전체 도서'],
      ['manage', '/library/manage', '서재 관리'],
      ['add-book', '/books/add', '책 추가'],
      ['import-books', '/books/import', '여러 권 한 번에 담기'],
      ['recap', '/books/recap', '주간 회상'],
    ]) {
      await page.goto(path);
      await expect(
        page.locator('main h1').filter({ hasText: heading })
      ).toBeVisible();
      await expect(page.locator('main > div').first()).toHaveCSS(
        'background-color',
        'rgb(255, 255, 255)'
      );
      // 실제 박스 좌표로 페이지·프로필·GNB·푸터의 최대 폭과 여백을 검증한다.
      const expectedWidth = Math.min(width, 1280);
      const frames = await page.locator('.page-width').evaluateAll((elements) =>
        elements
          .filter((element) => element.getClientRects().length > 0)
          .map((element) => {
            const { x, width } = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            return {
              x,
              width,
              left: style.paddingLeft,
              right: style.paddingRight,
            };
          })
      );
      expect(frames.length).toBeGreaterThanOrEqual(3);
      for (const frame of frames) {
        expect(Math.abs(frame.width - expectedWidth)).toBeLessThanOrEqual(1);
        expect(
          Math.abs(frame.x - (width - expectedWidth) / 2)
        ).toBeLessThanOrEqual(1);
        expect(frame.left).toBe(width >= 768 ? '40px' : '24px');
        expect(frame.right).toBe(width >= 768 ? '40px' : '24px');
      }
      if (name === 'library') {
        await expect(page.locator('main > header')).not.toHaveCSS(
          'background-color',
          'rgb(255, 255, 255)'
        );
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 1
        ),
        `${name} ${width}px 가로 넘침`
      ).toBe(true);
      if (name === 'notifications' && width === 1440) {
        await expect(
          page.locator('main').getByText('팔로우', { exact: true })
        ).toBeVisible();
        const filters = page.getByRole('group', { name: '알림 필터' });
        await filters
          .getByRole('button', { name: '읽지 않음', exact: true })
          .click();
        await expect(
          filters.getByRole('button', { name: '읽지 않음', exact: true })
        ).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 });
        await expect(page.getByText('댓글·답글', { exact: true })).toHaveCount(
          0
        );
        await filters
          .getByRole('button', { name: '전체', exact: true })
          .click();
      }
      if (name === 'library') {
        const nav = page.getByRole('navigation', { name: '서재 메뉴' });
        await expect(nav.getByRole('link', { name: '책장' })).toHaveAttribute(
          'aria-current',
          'page'
        );
        if (width === 1440)
          await expect(
            page.getByRole('combobox', { name: '기간 선택' })
          ).toHaveValue('all');
        else if (width < 768)
          await expect(
            page.getByRole('button', { name: '기간 선택 전체 기간' })
          ).toBeVisible();
      }
      if (name === 'feed') {
        await expect(
          page.getByText('팔로우한 사람이 책을 읽으면 여기에 쌓여요.', {
            exact: true,
          })
        ).toBeVisible({ timeout: 15_000 });
      }
      await expect(page.locator('main .animate-pulse')).toHaveCount(0, {
        timeout: 15_000,
      });
      await page.evaluate(() =>
        window.scrollTo({ top: 0, behavior: 'instant' })
      );
      await page.screenshot({
        path: testInfo.outputPath(`${name}-${width}.png`),
        fullPage: true,
        animations: 'disabled',
      });
    }
  }
});

test('디자인 점검: 홈과 정적 페이지의 공통 폭', async ({ page }) => {
  test.setTimeout(90_000);
  for (const width of [1920, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const path of ['/', '/updates', '/privacy', '/terms', '/contact']) {
      await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
      const frames = await page.locator('.page-width').evaluateAll((elements) =>
        elements
          .filter((element) => element.getClientRects().length > 0)
          .map((element) => {
            const { x, width } = element.getBoundingClientRect();
            return { x, width };
          })
      );
      expect(frames.length).toBeGreaterThanOrEqual(3);
      for (const frame of frames) {
        const expectedWidth = Math.min(width, 1280);
        expect(Math.abs(frame.width - expectedWidth)).toBeLessThanOrEqual(1);
        expect(
          Math.abs(frame.x - (width - expectedWidth) / 2)
        ).toBeLessThanOrEqual(1);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        ),
        path
      ).toBe(true);
    }
  }
});

test.skip(
  process.env.E2E_LOCAL_AUTH !== '1',
  '로컬 전용: E2E_LOCAL_AUTH=1과 로컬 Supabase가 필요합니다.'
);

for (const { path, api, message, empty } of [
  {
    path: '/notifications',
    api: '**/api/notifications?*',
    message: '알림을 불러오지 못했어요.',
    empty: '아직 알림이 없어요',
  },
  {
    path: '/feed',
    api: '**/api/feed?*',
    message: '독서 기록을 불러오지 못했어요.',
    empty: '팔로우한 사람이 책을 읽으면 여기에 쌓여요.',
  },
]) {
  test(`${path}: 장애를 빈 목록과 구분하고 재시도로 복구한다`, async ({
    page,
    reader,
  }) => {
    expect(reader.id).toBeTruthy();
    let failing = true;
    await page.route(api, (route) =>
      route.fulfill({
        status: failing ? 500 : 200,
        contentType: 'application/json',
        body: JSON.stringify(failing ? { error: 'test failure' } : []),
      })
    );
    await page.clock.install();
    await page.goto(path);

    // 첫 페이지는 서버가 빈 목록으로 전달한다. 캐시 만료 후 재접속 조회에 장애를 낸다.
    await expect(page.getByText(empty, { exact: true })).toBeVisible();
    await page.clock.fastForward(35000);
    await page.context().setOffline(true);
    await page.context().setOffline(false);
    const alert = page.getByRole('alert').filter({ hasText: message });
    await expect(alert).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(empty, { exact: true })).toHaveCount(0);

    failing = false;
    await alert.getByRole('button', { name: '다시 시도', exact: true }).click();
    await expect(alert).toHaveCount(0);
    await expect(page.getByText(empty, { exact: true })).toBeVisible();
  });
}

test('피드 추가 조회 실패 시 기존 기록을 유지하고 실패한 페이지만 재시도한다', async ({
  page,
  reader,
}) => {
  // 첫 페이지는 서버에서 내려오므로 브라우저의 API 모킹 대신 실제 로컬 기록을 준비한다.
  const books = Array.from({ length: 20 }, (_, index) => ({
    id: randomUUID(),
    user_id: reader.id,
    isbn: randomUUID(),
    title: '테스트 도서 ' + index,
    author: '테스트 저자',
    status: 'reading',
    is_public: true,
  }));
  const inserted = await reader.admin.from('books').insert(books);
  if (inserted.error) throw inserted.error;
  const activities = await reader.admin.from('activities').insert(
    books.map((book) => ({
      user_id: reader.id,
      book_id: book.id,
      activity_type: 'book_added',
    }))
  );
  if (activities.error) throw activities.error;
  let failing = true;
  let firstPageRequests = 0;
  await page.route('**/api/feed?*', (route) => {
    const offset = new URL(route.request().url()).searchParams.get('offset');
    if (offset === '0') firstPageRequests++;
    const failed = offset !== '0' && failing;
    return route.fulfill({
      status: failed ? 500 : 200,
      contentType: 'application/json',
      body: JSON.stringify(failed ? { error: 'test failure' } : []),
    });
  });
  // 첫 목록이 보이자마자 끝으로 이동한다. JS가 늦어도 서버 카드와 첫 렌더가 같아야 한다.
  const hydrationErrors: string[] = [];
  page.on('pageerror', (error) => {
    if (/hydration|#418/i.test(error.message))
      hydrationErrors.push(error.message);
  });
  let releaseScripts!: () => void;
  const scripts = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route('**/_next/static/chunks/**', async (route) => {
    if (route.request().resourceType() === 'script') await scripts;
    await route.continue();
  });
  try {
    await page.goto('/feed', { waitUntil: 'commit' });
    await expect(page.locator('[data-activity-count]')).toHaveAttribute(
      'data-activity-count',
      '20'
    );
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  } finally {
    releaseScripts();
  }
  const alert = page
    .getByRole('alert')
    .filter({ hasText: '독서 기록을 불러오지 못했어요.' });
  await expect(alert).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-activity-count]')).toHaveAttribute(
    'data-activity-count',
    '20'
  );
  await expect(page.getByText('모든 활동을 불러왔어요')).toHaveCount(0);

  failing = false;
  await alert.getByRole('button', { name: '다시 시도', exact: true }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.locator('[data-activity-count]')).toHaveAttribute(
    'data-activity-count',
    '20'
  );
  await expect(page.getByText('모든 활동을 불러왔어요')).toBeVisible();
  expect(firstPageRequests).toBe(0);
  expect(hydrationErrors).toEqual([]);
});

test('온보딩을 완료하면 공유할 책이 없는 빈 서재에 도착한다', async ({
  page,
  context,
  reader,
}) => {
  const reset = await reader.admin
    .from('profiles')
    .update({ onboarded_at: null })
    .eq('id', reader.id);
  if (reset.error) throw reset.error;

  await page.goto('/onboarding');
  await page.getByLabel('아이디', { exact: true }).fill('ab');
  await expect(
    page.getByRole('button', { name: '시작하기', exact: true })
  ).toBeDisabled();
  await page.getByLabel('아이디', { exact: true }).fill(reader.username);
  await page.getByLabel('닉네임', { exact: true }).fill('오픈점검');
  await expect(page.getByText('쓸 수 있는 아이디예요.')).toBeVisible();
  await expect(
    page.getByRole('button', { name: '시작하기', exact: true })
  ).toBeDisabled();
  await page.getByRole('checkbox', { name: /만 14세 이상/ }).check();
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  // 가려던 곳 없이 가입하면 빈 서재 전에 "읽은 책 고르기"를 거친다 — 건너뛰면 빈 서재다
  await expect(page).toHaveURL(/\/onboarding\/books/);
  await expect(
    page.getByRole('heading', { name: '기억나는 책을 골라 주세요' })
  ).toBeVisible();
  await page.getByRole('button', { name: '건너뛰기', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/${reader.username}(\\?|$)`));
  await expect(page.getByText('첫 책을 기록해 보세요')).toBeVisible();

  await expect(
    page.getByRole('button', { name: '서재 이미지 저장' })
  ).toHaveCount(0);

  await context.clearCookies();
  await page.goto(`/${reader.username}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    '오픈점검'
  );
  await expect(
    page.getByRole('region', { name: '나도 내 책장 만들기' })
  ).toBeVisible();
});

const shareTest = test.extend<{ shareableReader: Reader & { bookId: string } }>(
  {
    shareableReader: async ({ reader }, runTest) => {
      const title = '공유할 책';
      const isbn = randomUUID();
      const bookId = randomUUID();
      // 카탈로그에서 승인된 책이어야 공개 서재에 담긴다.
      const catalog = await reader.admin.from('global_books').insert({
        isbn,
        title,
        source: 'manual',
        review_status: 'approved',
      });
      if (catalog.error) throw catalog.error;

      try {
        const { error } = await reader.admin.from('books').insert({
          id: bookId,
          user_id: reader.id,
          isbn,
          title,
          status: 'reading',
          is_public: true,
        });
        if (error) throw error;
        await runTest({ ...reader, bookId });
      } finally {
        const removed = await reader.admin
          .from('global_books')
          .delete()
          .eq('isbn', isbn);
        if (removed.error) throw removed.error;
      }
    },
  }
);

const shareImagePng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7V8AAAAASUVORK5CYII=',
  'base64'
);

shareTest(
  '책 기록 모달은 다운로드와 링크 보내기를 한 줄로 제공한다',
  async ({ page, shareableReader: reader, baseURL }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          (window as Window & { sharedLink?: ShareData }).sharedLink = data;
        },
      });
    });
    const bookPath = `/${reader.username}/${reader.bookId}`;
    await page.route(`**${bookPath}/story-image`, (route) =>
      route.fulfill({ contentType: 'image/png', body: shareImagePng })
    );
    await page.goto(bookPath);
    await page.getByRole('button', { name: '기록 공유', exact: true }).click();

    const dialog = page.getByRole('dialog', { name: '기록 공유하기' });
    const saveImage = dialog.getByRole('button', { name: '이미지 다운로드' });
    const sendLink = dialog.getByRole('button', { name: '링크 보내기' });
    await expect(saveImage).toBeEnabled();
    await expect(sendLink).toBeInViewport({ ratio: 1 });
    await expect(saveImage).toBeInViewport({ ratio: 1 });
    await expect(
      dialog.getByRole('button', { name: '이미지 공유하기' })
    ).toHaveCount(0);
    // 공유창이 확대되는 중에 두 버튼을 서로 다른 프레임에서 재지 않는다.
    await dialog.evaluate(async (element) => {
      await Promise.all(
        element.getAnimations().map((animation) => animation.finished)
      );
    });
    const imageButton = await saveImage.boundingBox();
    const linkButton = await sendLink.boundingBox();
    expect(imageButton).toMatchObject({
      y: linkButton!.y,
      width: linkButton!.width,
      height: linkButton!.height,
    });

    const download = page.waitForEvent('download');
    await saveImage.click();
    expect((await download).suggestedFilename()).toBe(
      `page0127-${reader.username}-book.png`
    );
    const sharedLink = () =>
      page.evaluate(
        () => (window as Window & { sharedLink?: ShareData }).sharedLink
      );
    expect(await sharedLink()).toBeUndefined();
    await sendLink.click();
    const expected = new URL(bookPath, baseURL);
    expected.searchParams.set('from', 'share');
    expect(await sharedLink()).toEqual({
      title: '공유할 책',
      url: expected.toString(),
    });
  }
);

shareTest(
  '서재 설정을 열고 책 기록 이미지 생성이 실패하면 재시도하고 다운로드한다',
  async ({ page, shareableReader: reader }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async () => {},
      });
    });
    const bookPath = `/${reader.username}/${reader.bookId}`;
    let failing = true;
    await page.route(`**${bookPath}/story-image`, (route) =>
      failing
        ? route.fulfill({ status: 500, body: 'test failure' })
        : route.fulfill({ contentType: 'image/png', body: shareImagePng })
    );
    await page.goto(`/${reader.username}`);
    await expect(
      page.getByRole('button', { name: '서재 이미지 저장' })
    ).toHaveCount(0);
    await page.getByRole('button', { name: '서재 설정' }).click();
    await expect(
      page.getByRole('dialog').getByRole('link', { name: '프로필 설정' })
    ).toHaveAttribute('href', '/settings');
    await page.goto(bookPath);
    await page.getByRole('button', { name: '기록 공유', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('이미지를 만들지 못했어요.')).toBeVisible();
    failing = false;
    await dialog.getByRole('button', { name: '다시 시도' }).click();
    await expect(
      dialog.getByRole('button', { name: '이미지 다운로드' })
    ).toBeEnabled();
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: '이미지 다운로드' }).click();
    expect((await download).suggestedFilename()).toBe(
      `page0127-${reader.username}-book.png`
    );
  }
);

test('데스크톱 헤더의 프로필이 책 추가와 메뉴의 세로 가운데에 맞는다', async ({
  page,
  reader,
}) => {
  const { error } = await reader.admin
    .from('profiles')
    .update({ photo_url: '/images/no-book.jpg' })
    .eq('id', reader.id);
  if (error) throw error;

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/books/add');
  const header = page.getByRole('banner');
  const profile = header.getByRole('button', { name: '오픈점검 메뉴' });
  await expect(profile.locator('[data-slot=avatar-image]')).toBeVisible();

  const centerY = (control: typeof profile) =>
    control.evaluate((element) => {
      const { top, height } = element.getBoundingClientRect();
      return top + height / 2;
    });
  const [profileCenter, addBookCenter, menuCenter] = await Promise.all([
    centerY(profile),
    centerY(header.getByRole('link', { name: '책 등록', exact: true })),
    centerY(header.getByRole('link', { name: /^둘러보기/ })),
  ]);
  expect(profileCenter).toBeCloseTo(addBookCenter, 0);
  expect(profileCenter).toBeCloseTo(menuCenter, 0);
});

shareTest(
  '책 수정에서 추가한 문장은 새로고침 후에도 보인다',
  async ({ page, shareableReader }) => {
    const path = `/${shareableReader.username}/${shareableReader.bookId}`;
    const quote = '책을 수정하면서 모아 둔 문장';

    await page.goto(`${path}/edit`);
    await page
      .getByRole('button', { name: '문장 추가', exact: true })
      .press('Enter');
    const quoteInput = page.getByRole('textbox', {
      name: '문장 1',
      exact: true,
    });
    await expect(quoteInput).toBeFocused();
    await quoteInput.fill(quote);
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('textbox', { name: '문장 1 쪽수' })
    ).toBeFocused();
    await page.getByRole('button', { name: '수정하기', exact: true }).click();

    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await page.reload();
    await expect(
      page.locator('#my-quotes').getByText(quote, { exact: true })
    ).toBeVisible();
  }
);

test('검색·등록·수정한 기록은 새로고침 후 유지되고 보관하면 방문자에게 숨겨진다', async ({
  page,
  context,
  reader,
  browser,
  baseURL,
}) => {
  // 서점 검색 결과를 재현하므로 검수 대기 중인 직접 등록 도서는 제외한다.
  const sample = await reader.admin
    .from('global_books')
    .select('*')
    .eq('review_status', 'approved')
    .eq('source', 'yes24')
    .limit(1)
    .single();
  if (sample.error) throw sample.error;
  const book = sample.data;
  // 외부 공급자만 고정한다. 등록·수정·공개 여부는 실제 로컬 앱/DB를 통과한다.
  const providerBook = {
    isbn: book.isbn,
    title: book.title,
    subTitle: book.sub_title,
    author: book.author ?? '',
    publisher: book.publisher ?? '',
    pubDate: book.pub_date,
    description: book.description ?? '',
    category: book.category ?? '',
    coverImage: '',
    spineImage: null,
    backImage: null,
    page: book.page_count,
    toc: null,
    dimensions: null,
    source: book.source ?? 'manual',
    providerItemId: book.provider_item_id,
    providerLink: '',
  };
  // 응답을 직접 풀어야 느린 검색과 즉시 끝나는 검색에서 같은 검사를 할 수 있다.
  let finishSearch!: () => void;
  const responseReady = new Promise<void>((resolve) => {
    finishSearch = resolve;
  });
  await page.route('**/api/books/search?*', async (route) => {
    await responseReady;
    await route.fulfill({
      json: { items: [providerBook], totalResults: 1, page: 1 },
    });
  });
  await page.route('**/api/books/detail?*', (route) =>
    route.fulfill({ json: providerBook })
  );
  await page.goto('/books/add');
  const input = page.getByRole('textbox', { name: '도서 제목 또는 ISBN' });
  await input.fill(book.title);
  const loading = page.getByText('서점에서 책을 찾는 중…', { exact: true });
  try {
    await expect(loading).toBeVisible();
    await expect(input).toBeEditable();
    await expect(
      page.getByRole('button', { name: '검색 중', exact: true })
    ).toBeDisabled();
  } finally {
    finishSearch();
  }
  const title = page.getByRole('heading', {
    level: 3,
    name: book.title,
    exact: true,
  });
  const checkbox = page.getByRole('checkbox', {
    name: book.title + ' 선택',
    exact: true,
  });
  const desktopViewport = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await title.click();
  await expect(loading).toBeHidden();
  await expect(checkbox).toBeChecked();
  await expect(page.getByText('1권 선택', { exact: true })).toBeVisible();
  await title.click();
  await expect(checkbox).not.toBeChecked();
  if (desktopViewport) {
    await page.setViewportSize(desktopViewport);
    await title.click();
    await expect(checkbox).not.toBeChecked();
  }
  await page.getByRole('button', { name: '추가', exact: true }).click();
  await page.getByRole('button', { name: '4점', exact: true }).click();
  await page
    .getByLabel('이 책을 한 문장으로 남긴다면?')
    .fill('처음 남긴 독서 기록');
  await page
    .getByLabel('나만의 메모', { exact: true })
    .fill('주인만 읽는 테스트 메모');
  const savedResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/books') &&
      response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: '등록하기', exact: true }).click();
  const saved = await savedResponse;
  expect(saved.status()).toBe(201);
  const record = await saved.json();
  await expect(
    page.getByRole('button', { name: '내 책장 보기' })
  ).toBeVisible();

  const path = `/${reader.username}/${record.id}`;
  await page.goto(`${path}/edit`);
  await page.getByRole('button', { name: '5점', exact: true }).click();
  await page
    .getByLabel('이 책을 한 문장으로 남긴다면?')
    .fill('수정한 독서 기록');
  await page.getByRole('button', { name: '수정하기', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  await page.reload();
  await expect(
    page.getByText('수정한 독서 기록', { exact: true }).first()
  ).toBeVisible();
  const persisted = await reader.admin
    .from('books')
    .select('rating, one_line_review')
    .eq('id', record.id)
    .single();
  expect(persisted.data).toEqual({
    rating: 5,
    one_line_review: '수정한 독서 기록',
  });
  await expect(
    page.getByText('주인만 읽는 테스트 메모', { exact: true })
  ).toBeVisible();
  const visitor = await browser.newContext({ baseURL });
  try {
    const publicRecord = await visitor.request.get(`/api/books/${record.id}`);
    expect(publicRecord.status()).toBe(200);
    expect((await publicRecord.json()).personal_memo).toBeNull();
  } finally {
    await visitor.close();
  }

  await page
    .getByRole('button', { name: '비공개로 변경', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: '공개로 변경', exact: true })
  ).toBeVisible();
  await context.clearCookies();
  await page.goto(path);
  await expect(page.getByText('이 페이지는 책장에 없어요')).toBeVisible();
  const hidden = await page.request.get(`/api/books/${record.id}`);
  expect(hidden.status()).toBe(404);
});

test('일괄 알림 관리: 선택 삭제와 페이지 밖 읽은 알림 삭제', async ({
  page,
  reader,
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const rows = Array.from({ length: 44 }, (_, index) => ({
    id: randomUUID(),
    user_id: reader.id,
    actor_id: reader.id,
    type: 'follow',
    is_read: index >= 2,
    created_at: '2025-01-01T00:00:00Z',
  }));
  const inserted = await reader.admin.from('notifications').insert(rows);
  if (inserted.error) throw inserted.error;
  const visitor = await browser.newContext({ baseURL });
  try {
    expect(
      (
        await visitor.request.post('/api/notifications/bulk', {
          data: {
            requestId: randomUUID(),
            action: 'delete_selected',
            ids: [rows[0].id],
          },
        })
      ).status()
    ).toBe(401);
  } finally {
    await visitor.close();
  }
  await page.goto('/notifications');
  await page.getByRole('button', { name: '선택', exact: true }).click();
  await page
    .getByRole('checkbox', { name: /알림 선택:/ })
    .first()
    .check();
  await page
    .getByRole('group', { name: '알림 선택 관리' })
    .getByRole('button', { name: '삭제', exact: true })
    .click();
  await expect(page.getByRole('alertdialog')).toContainText('알림 1개');
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '삭제', exact: true })
    .click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect
    .poll(
      async () =>
        (
          await reader.admin
            .from('notifications')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', reader.id)
        ).count
    )
    .toBe(43);
  const unreadBefore = (
    await reader.admin
      .from('notifications')
      .select('id')
      .eq('user_id', reader.id)
      .eq('is_read', false)
  ).data!;
  await page.getByRole('button', { name: '알림 더보기' }).click();
  await page.getByRole('menuitem', { name: '읽은 알림 모두 삭제' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('불러오지 않은');
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '삭제', exact: true })
    .click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  const remaining = await reader.admin
    .from('notifications')
    .select('id,is_read')
    .eq('user_id', reader.id);
  expect(remaining.data?.map((row) => row.id).sort()).toEqual(
    unreadBefore.map((row) => row.id).sort()
  );
  expect(remaining.data?.every((row) => !row.is_read)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1
    )
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath('notifications-bulk-mobile.png'),
    fullPage: true,
    animations: 'disabled',
  });
});

test('일괄 서재 관리: 회독별 선택·비공개 복구·선택 삭제와 실패 재시도', async ({
  page,
  reader,
}) => {
  test.setTimeout(90_000);
  // 미승인 도서는 DB에서 비공개로 고정된다. 동일한 승인 도서의 회독만 구분한다.
  const catalog = await reader.admin
    .from('global_books')
    .select('isbn,title')
    .eq('review_status', 'approved')
    .eq('source', 'yes24')
    .order('isbn')
    .limit(2);
  if (catalog.error) throw catalog.error;
  expect(catalog.data).toHaveLength(2);
  const [book, wishlist] = catalog.data;
  const records = [
    {
      id: randomUUID(),
      user_id: reader.id,
      ...book,
      status: 'completed',
      read_count: 1,
      is_public: true,
      completed_date: '2025-10-01',
    },
    {
      id: randomUUID(),
      user_id: reader.id,
      ...book,
      status: 'completed',
      read_count: 2,
      is_public: true,
      completed_date: '2026-10-01',
    },
    {
      id: randomUUID(),
      user_id: reader.id,
      ...wishlist,
      status: 'want_to_read',
      read_count: 1,
      is_public: false,
      completed_date: null,
    },
  ];
  const inserted = await reader.admin.from('books').insert(records);
  if (inserted.error) throw inserted.error;
  await page.goto(`/${reader.username}`);
  await page.getByRole('button', { name: '서재 설정' }).click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: '책장 관리', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: '서재 관리' })).toBeVisible();
  const rows = page
    .getByRole('list', { name: '독서 기록' })
    .getByRole('checkbox');
  const reading = (n: number) =>
    page.getByRole('checkbox', {
      name: `${book.title} ${n}회독 선택`,
      exact: true,
    });
  const filterBy = async (name: string, option: string) => {
    await page.getByRole('combobox', { name, exact: true }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
  };
  const changeVisibility = async (name: string) => {
    await page.getByRole('button', { name, exact: true }).click();
    // 저장이 성공하면 선택이 해제된다. 확인창은 삭제에만 뜬다.
    await expect(
      page.getByText('0개 기록 선택', { exact: true })
    ).toBeVisible();
  };

  await expect(rows).toHaveCount(3);
  await reading(1).check();
  await changeVisibility('비공개로 변경');
  const privacy = await reader.admin
    .from('books')
    .select('id,is_public')
    .in(
      'id',
      records.map((row) => row.id)
    );
  if (privacy.error) throw privacy.error;
  expect(privacy.data.find((row) => row.id === records[0].id)?.is_public).toBe(
    false
  );
  expect(privacy.data.find((row) => row.id === records[1].id)?.is_public).toBe(
    true
  );

  await filterBy('공개 범위', '비공개');
  await expect(rows).toHaveCount(2);
  await reading(1).check();
  await changeVisibility('공개로 변경');
  await expect(rows).toHaveCount(1);
  await expect(reading(1)).toHaveCount(0);
  await expect(page.getByText('총 1개 기록 · 1페이지')).toBeVisible();
  await filterBy('공개 범위', '전체 범위');
  await expect(rows).toHaveCount(3);
  await reading(2).check();
  await filterBy('독서 상태', '완독');
  await expect(rows).toHaveCount(2);
  await expect(page.getByText('0개 기록 선택', { exact: true })).toBeVisible();
  await reading(2).check();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, {
    timeout: 10000,
  });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({
    path: test.info().outputPath('library-management-mobile.png'),
    fullPage: true,
    animations: 'disabled',
  });
  let fail = true;
  await page.route('**/api/books/bulk', (route) =>
    fail
      ? route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: '테스트 실패: 다시 시도해주세요.' }),
        })
      : route.continue()
  );
  await page
    .getByRole('group', { name: '서재 일괄 관리' })
    .getByRole('button', { name: '삭제', exact: true })
    .click();
  await expect(page.getByRole('alertdialog')).toContainText('복구할 수 없어요');
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '삭제', exact: true })
    .click();
  await expect(page.getByRole('alertdialog').getByRole('alert')).toContainText(
    '테스트 실패'
  );
  fail = false;
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '삭제', exact: true })
    .click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(
    (
      await reader.admin.from('books').select('id').eq('user_id', reader.id)
    ).data
      ?.map((row) => row.id)
      .sort()
  ).toEqual([records[0].id, records[2].id].sort());
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1
    )
  ).toBe(true);
});

test('320px 책 추가에서 다시 추가와 긴 제목이 문서 폭을 늘리지 않는다', async ({
  page,
  reader,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  const title = 'Supercalifragilisticexpialidocious'.repeat(4);
  const owned = {
    isbn: '9788937460449',
    title,
    author: '검수 저자',
    publisher: '검수 출판사',
    source: 'yes24',
    coverImage: '',
  };
  const fresh = {
    ...owned,
    isbn: '9788937460029',
    title: '서재에 없는 책',
  };
  const inserted = await reader.admin.from('books').insert({
    user_id: reader.id,
    isbn: owned.isbn,
    title,
    status: 'completed',
    read_count: 1,
  });
  if (inserted.error) throw inserted.error;
  await page.route('**/api/books/search?*', (route) =>
    route.fulfill({ json: { items: [owned, fresh], totalResults: 2 } })
  );
  await page.route('**/api/books/detail?*', (route) =>
    route.fulfill({ json: owned })
  );

  await page.goto('/books/add?q=모바일검수');
  const badge = page.getByText('서재에 있음', { exact: true });
  const ownedResult = page.locator('article').filter({ has: badge });
  const again = ownedResult.getByRole('button', { name: '다시 추가' });
  await expect(again).toHaveAccessibleDescription('서재에 있음', {
    timeout: 15_000,
  });
  await expect(
    page.getByRole('button', { name: '추가', exact: true })
  ).toHaveCount(1);

  const badgeBox = (await badge.boundingBox())!;
  const buttonBox = (await again.boundingBox())!;
  expect(badgeBox.y + badgeBox.height).toBeLessThanOrEqual(buttonBox.y);

  await again.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: '이미 등록된 책이에요' });
  await expect(dialog).toBeVisible();
  await expect
    .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBeLessThanOrEqual(1);
  await dialog.getByRole('button', { name: '2회독 등록' }).click();
  await expect(page.getByRole('switch', { name: '공개 설정' })).toBeVisible();

  const rootOverflow = await page.evaluate(() => {
    window.scrollTo(10000, window.scrollY);
    return {
      width: document.documentElement.scrollWidth,
      x: window.scrollX,
    };
  });
  expect(rootOverflow).toEqual({ width: 320, x: 0 });
});

test('통합 둘러보기 회원', async ({ page, reader }) => {
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/books/all');
    await expect(page.getByRole('link', { name: '책 이야기순' })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width);
    const nav = page.getByRole('navigation', {
      name: width < 640 ? '하단 탭 메뉴' : '주요 메뉴',
    });
    await expect(nav.getByRole('link')).toHaveText([
      /책 이야기/,
      '전체 도서',
      ...(width < 640 ? ['책 등록'] : []),
      '내 서재',
      /둘러보기/,
    ]);
    await nav.getByRole('link', { name: /둘러보기/ }).click();
    await expect(
      page.getByRole('heading', { name: '둘러보기', exact: true })
    ).toBeVisible();
    const main = page.getByRole('main');
    const profile = main.locator('#my-reading');
    if (width < 1024) {
      await expect(profile).toContainText('오픈점검');
      await expect(profile.getByRole('link')).toHaveAttribute(
        'href',
        '/' + reader.username
      );
    } else await expect(profile).toBeHidden();
    await expect(main.getByRole('link', { name: '공식 서재' })).toHaveAttribute(
      'href',
      '/page0127'
    );
    await expect(main.locator('a[href="/book-calendar"]')).toBeVisible();
    await expect(main.locator('a[href="/blog?view=maps"]')).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: '책 등록', exact: true })
    ).toHaveCount(1);
    await expect(main.locator('a[href="/settings"]')).toHaveCount(1);
    await expect(nav.getByRole('link', { name: '내 서재' })).toHaveAttribute(
      'href',
      '/' + reader.username
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width);
    if (process.env.QA_OUT)
      await page.screenshot({
        path: process.env.QA_OUT + '/member-' + width + '.png',
        style: 'nextjs-portal{display:none!important}',
      });
    await page.getByRole('link', { name: '책 등록', exact: true }).click();
    await expect(page).toHaveURL(/\/books\/add$/);
    await nav.getByRole('link', { name: /둘러보기/ }).click();
  }
  await page.getByRole('link', { name: /온라인 필사.*어린 왕자/ }).click();
  await expect(page).toHaveURL(/\/typing\/little-prince/);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const nav = page.getByRole('navigation', {
      name: width < 640 ? '하단 탭 메뉴' : '주요 메뉴',
    });
    await expect(nav.getByRole('link', { name: '내 서재' })).toHaveAttribute(
      'href',
      '/' + reader.username
    );
    await expect(nav.getByRole('link', { name: /둘러보기/ })).toHaveAttribute(
      'aria-current',
      'page'
    );
  }
  await page
    .getByRole('banner')
    .getByRole('link', { name: /둘러보기/ })
    .click();
  await expect(page).toHaveURL(/\/books\/discover/);
});

for (const width of [390, 640, 762, 879, 880, 1024, 1440]) {
  test(`헤더 연속성 ${width}px 회원에서 로그아웃까지`, async ({
    page,
    reader,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const mobile = width < 640;
    const nav = page.getByRole('navigation', {
      name: mobile ? '하단 탭 메뉴' : '주요 메뉴',
    });
    const header = page.getByRole('banner');
    await page.goto('/books/discover');
    await expect(nav.getByRole('link', { name: '내 서재' })).toHaveAttribute(
      'href',
      '/' + reader.username
    );
    await expect(header.getByRole('button', { name: /알림/ })).toBeVisible();
    await page.route('**/api/auth/shell', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      await route.continue();
    });
    for (const member of [true, false]) {
      const shelf = member ? '내 서재' : '공식 서재';
      await expect(nav.getByRole('link', { name: shelf })).toBeVisible();
      expect(
        await header.evaluate((el) => el.scrollWidth <= el.clientWidth)
      ).toBe(true);
      if (width >= 880) {
        const field = header.getByRole('searchbox');
        await expect(field).toBeVisible();
        expect((await field.boundingBox())!.width).toBeGreaterThanOrEqual(180);
      } else {
        await expect(
          header.getByRole('button', { name: '도서 검색' })
        ).toBeVisible();
      }
      // 화면 이동이 끝난 시점뿐 아니라 중간 프레임에서 사라진 메뉴도 검출한다.
      await page.evaluate(
        ({ mobile, shelf, member }) => {
          const gaps: string[] = [];
          let frame = 0;
          function sample() {
            const menu = document.querySelector(
              mobile ? 'nav[data-bottom-bar]' : 'header nav'
            );
            const header = document.querySelector('header');
            if (
              !menu?.textContent?.includes(shelf) ||
              !header?.querySelector(
                member ? 'button[aria-label^="알림"]' : 'a[href^="/login"]'
              ) ||
              (member &&
                (!header.querySelector('button[aria-label$=" 메뉴"]') ||
                  (!mobile && !header.querySelector('a[href="/books/add"]'))))
            ) {
              if (gaps.length < 3)
                gaps.push(location.pathname + ': ' + menu?.textContent);
            }
            frame = requestAnimationFrame(sample);
          }
          sample();
          Object.assign(window, {
            endHeaderSample: () => {
              cancelAnimationFrame(frame);
              return gaps;
            },
          });
        },
        { mobile, shelf, member }
      );
      for (const [label, path] of [
        ['서비스 소개', '/about'],
        ['전체 도서', '/books/all'],
        ['둘러보기', '/books/discover'],
      ]) {
        const area = path === '/about' ? page.getByRole('main') : nav;
        await area.getByRole('link', { name: new RegExp(label) }).click();
        await expect(page).toHaveURL(path, { timeout: 45000 });
        await expect(nav.getByRole('link', { name: shelf })).toBeVisible();
      }
      expect(
        await page.evaluate(() =>
          (
            window as Window & { endHeaderSample?: () => string[] }
          ).endHeaderSample?.()
        )
      ).toEqual([]);
      if (member) {
        const profile = header.getByRole('button', { name: '오픈점검 메뉴' });
        if (mobile) {
          const search = header.getByRole('button', { name: '도서 검색' });
          const bell = header.getByRole('button', { name: /알림/ });
          const boxes = await Promise.all(
            [search, bell, profile].map((b) => b.boundingBox())
          );
          const centers = boxes.map((b) => b!.x + b!.width / 2);
          expect(centers[1] - centers[0]).toBeCloseTo(44, 0);
          expect(centers[2] - centers[1]).toBeCloseTo(44, 0);
          await search.click();
          await expect(page.getByRole('searchbox')).toBeFocused();
          await page.getByRole('button', { name: '검색 닫기' }).click();
        }
        await profile.click();
        await expect(
          page.getByRole('dialog', { name: '도서 검색' })
        ).toBeHidden();
        await expect(
          page.getByRole('menuitem', { name: '설정' })
        ).toHaveAttribute('href', '/settings');
        await page.getByRole('menuitem', { name: '로그아웃' }).click();
        await expect(
          header.getByRole('link', { name: '로그인', exact: true })
        ).toBeVisible();
      }
    }
  });
}
