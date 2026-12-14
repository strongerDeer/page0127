import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('전체 도서에서 비회원이 고른 책을 보관하고 로그인으로 이동한다', async ({
  page,
}) => {
  await page.goto('/books/all');
  const wish = page.getByRole('button', { name: /, 읽고 싶어요$/ }).first();
  test.skip((await wish.count()) === 0, '공개 도서가 없습니다.');
  const title = (await wish.getAttribute('aria-label'))!.replace(
    /, 읽고 싶어요$/,
    ''
  );
  await wish.click();
  await expect(page).toHaveURL(/\/login/);
  const saved = await page.evaluate(() =>
    localStorage.getItem('page0127:pending-shelf')
  );
  expect(JSON.parse(saved ?? '{}').books).toContainEqual(
    expect.objectContaining({ title, status: 'want_to_read' })
  );
});

test('홈에서 책 고르기 장을 펼치면 표지가 나타난다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?from=library_taste');
  const book = page.locator('[data-book="on"]');
  await expect(book).toBeVisible();
  const pick = book.locator('[data-book-page="pick"]');
  const cover = pick.locator('[data-pick-cover] img').first();
  test.skip((await cover.count()) === 0, '고를 수 있는 표지가 없습니다.');
  await expect(cover).toBeHidden();
  await page.getByRole('link', { name: '내 책장 만들어 보기' }).click();
  await expect(pick).toHaveAttribute('data-book-illustrations-ready', '');
  await expect(cover).toBeVisible();
});

test('어린 왕자 본문은 필사 시작 시 열리고 장 선택 뒤 입력할 수 있다', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const response = await page.goto('/typing/little-prince');
  expect(await response!.text()).not.toContain(
    '여섯 살 때, 나는 원시림에 관한'
  );
  await page.getByRole('button', { name: '필사 시작하기' }).click();
  await page.getByRole('option', { name: /장 고르기/ }).click();
  const list = page.getByRole('listbox', { name: '장 고르기' });
  await expect(list.getByRole('option')).toHaveCount(27);
  await list.getByRole('option').first().click();
  await expect(page.locator('#typing-room textarea')).toBeEditable();
});

test('필사 창 직접 링크는 본문 로딩 전에도 이동할 자리가 있다', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/typing/little-prince#typing-room');
  await expect(
    page.getByRole('listbox', { name: '필사 방식 고르기' })
  ).toBeInViewport();
});

test('공지의 지난 이력은 펼친 직후 보이고 다시 접힌다', async ({ page }) => {
  await page.goto('/updates');
  const history = page.locator('details').filter({ hasText: '전체 이력 보기' });
  const toggle = history.locator('summary');
  const entry = history.locator('li').first();
  await expect(entry).toBeHidden();
  await toggle.click();
  await expect(entry).toBeVisible();
  await toggle.click();
  await expect(entry).toBeHidden();
});

test('책 이야기의 관계도는 스크립트가 실행되기 전에도 모바일 화면 폭을 늘리지 않는다', async ({
  page,
}) => {
  await page.route('**/*', (route) =>
    route.request().resourceType() === 'script'
      ? route.abort()
      : route.continue()
  );
  const response = await page.goto('/blog/daeonsil-repair-report', {
    waitUntil: 'domcontentloaded',
  });
  test.skip(
    response?.status() === 404,
    '테스트 DB에 해당 책 이야기가 없습니다.'
  );
  expect(response?.ok()).toBeTruthy();
  const slider = page.locator(
    '#character-map [aria-roledescription="carousel"]'
  );
  test.skip(
    (await slider.count()) === 0,
    '이 환경에 모바일 관계도 카드가 없습니다.'
  );
  await expect(slider).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(390);
  await expect(slider.locator('img').first()).toBeVisible();
});

test('책 이야기의 웹폰트가 늦거나 실패해도 본문을 읽을 수 있다', async ({
  page,
}) => {
  await page.route('**/pretendardvariable-dynamic-subset.min.css', (route) =>
    route.fulfill({ contentType: 'text/css', body: '/* offline */' })
  );
  await page.addInitScript(() => {
    const load = document.fonts.load.bind(document.fonts);
    document.fonts.load = (font, text) => {
      if (!font.includes('Pretendard Variable')) return load(font, text);
      return new Promise((_, reject) =>
        window.addEventListener(
          'test-font-error',
          () => reject(new Error('font unavailable')),
          { once: true }
        )
      );
    };
  });
  const response = await page.goto('/blog/daeonsil-repair-report', {
    waitUntil: 'load',
  });
  test.skip(
    response?.status() === 404,
    '테스트 DB에 해당 책 이야기가 없습니다.'
  );
  const story = page.locator('[data-story-article]');
  const root = page.locator('html');
  await expect(story.locator('h1')).toBeVisible();
  await expect(story.locator('#review')).toBeVisible();
  await expect(root).toHaveAttribute('data-story-font-pending', '');
  await expect(story).not.toHaveCSS('font-family', /Pretendard Variable/);
  await page.evaluate(() => window.dispatchEvent(new Event('test-font-error')));
  await expect(root).not.toHaveAttribute('data-story-font-pending', '', {
    timeout: 5500,
  });
  await expect(story.locator('h1')).toBeVisible();
});
