import { expect, test } from '@playwright/test';

test('표지 경계와 미리보기의 크기·키보드·화면 가장자리', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/books/all');
  const links = page.locator('main article a[aria-label$="상세 내용 보기"]');
  test.skip((await links.count()) === 0, '검증할 공개 도서가 없습니다.');
  const first = links.first();
  await expect(first).not.toHaveAttribute('title');
  const image = first.locator('img').last();
  if (await image.count()) {
    await expect(image).toHaveCSS('outline-style', 'solid');
    await expect(image).toHaveCSS('outline-width', '1px');
  }

  // 포커스만으로 열리고, Enter는 계속 원래 상세 링크로 이동해야 한다.
  await first.focus();
  const preview = page.getByRole('tooltip');
  await expect(preview).toBeVisible();
  await expect(preview).toHaveCSS('width', '320px');
  await expect(preview.locator('p').nth(1)).toHaveCSS('font-size', '15px');
  await expect(preview.locator('p').nth(1)).toHaveCSS('line-height', '24px');
  await expect(first).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
  await expect(first).toBeFocused();
  await page.keyboard.press('Tab');

  // 줄 끝 카드에서도 패널 전체를 화면 안에 배치한다.
  const index = Math.min(5, (await links.count()) - 1);
  const edge = links.nth(index);
  // 누워 있는(안 보이는) 책등은 닿기 전엔 받지 않는다 — 크롬이 lazy 여도 다 받던 문제(2026-11-23)
  await expect(edge.locator('img[data-spine]')).toHaveCount(0);
  await edge.hover();
  await expect(preview).toBeVisible();
  // hover 순간 책등을 바로(eager) 받는다 — 사파리도 누운 lazy 이미지를 안 받으므로 eager 여야 한다.
  const spine = edge.locator('img[data-spine]');
  if (await spine.count()) {
    await expect(spine).toHaveAttribute('loading', 'eager');
  }
  const bounds = await preview.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(15);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(1265);
  // 패널 위로 포인터를 옮겨도 사라지지 않아야 읽을 수 있다.
  await preview.hover();
  await expect(preview).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await first.focus();
  await expect(preview).toBeVisible();
  await expect(first.locator('div').nth(1)).toHaveCSS('transform', 'none');
  const destination = await first.getAttribute('href');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`${destination}$`));
});

test('터치에서는 미리보기 없이 첫 탭에 상세로 이동한다', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    const page = await context.newPage();
    await page.goto('/books/all');
    const first = page
      .locator('main article a[aria-label$="상세 내용 보기"]')
      .first();
    test.skip((await first.count()) === 0, '검증할 공개 도서가 없습니다.');
    const destination = await first.getAttribute('href');
    await first.tap();
    await expect(page).toHaveURL(new RegExp(`${destination}$`));
    await expect(page.getByRole('tooltip')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('전체 도서의 첫 두 줄은 JS 없이도 화면 폭과 배율에 맞는 사본 하나만 요청한다', async ({
  browser,
  baseURL,
}) => {
  for (const [width, height, deviceScaleFactor, limit, size] of [
    [1350, 940, 1, 12, 'M'],
    [412, 823, 1.75, 4, 'M'],
    [390, 844, 3, 4, 'L'],
  ] as const) {
    const context = await browser.newContext({
      baseURL,
      viewport: { width, height },
      deviceScaleFactor,
      javaScriptEnabled: false,
    });
    try {
      const page = await context.newPage();
      const requests: string[] = [];
      page.on('request', (req) => {
        if (/^https:\/\/image\.yes24\.com\/goods\/\d+\/[ML]$/.test(req.url()))
          requests.push(req.url());
      });
      await page.goto('/books/all');
      const covers = page.locator(
        'main article picture img[srcset*="image.yes24.com"]'
      );
      if (!(await covers.count())) continue;
      const expected = await page
        .locator(
          `main article:nth-child(-n+${limit}) picture img[srcset*="image.yes24.com"]`
        )
        .evaluateAll((nodes) =>
          nodes.map((node) => (node as HTMLImageElement).currentSrc)
        );
      for (const url of expected)
        expect(url).toMatch(new RegExp('/' + size + '$'));
      expect(requests.sort()).toEqual([...new Set(expected)].sort());
    } finally {
      await context.close();
    }
  }
});
