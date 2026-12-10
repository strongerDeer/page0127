import { expect, type Page, test } from '@playwright/test';

const cover = (page: Page) => page.locator('[data-cover-book]');

const openCover = async (page: Page) => {
  await page.goto('/#book-cover', { waitUntil: 'domcontentloaded' });
  await expect(
    page.locator('[data-book="on"] [data-book-page="cover"][data-book-current]')
  ).toBeVisible({ timeout: 15000 });
};

const expectCoverAndActions = async (page: Page) => {
  await expect
    .poll(async () => {
      const rect = await cover(page).boundingBox();
      return rect && rect.width / rect.height;
    })
    .toBeCloseTo(0.7, 2);
  for (const name of ['내 책장 만들어 보기', '어떻게 쓰나요?']) {
    const action = page.getByRole('link', { name, exact: true });
    await expect(action).toBeInViewport({ ratio: 0.99 });
    await action.click({ trial: true });
  }
};

test.describe('모바일 홈 표지', () => {
  test.use({ isMobile: true, hasTouch: true });

  test('320px 모바일에서 첫 스와이프로 책이 펼쳐진다', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await openCover(page);
    await expectCoverAndActions(page);

    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: 32, y: 460 }],
      });
      // 여백에서 한 번 밀어 링크와 무관하게 표지 쪽의 스크롤 전달을 확인한다.
      for (let y = 410; y >= 80; y -= 45) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: 32, y }],
        });
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() => resolve())
            )
        );
      }
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      await expect(
        page.locator('[data-book-page="why"][data-book-current]')
      ).toBeVisible();
    } finally {
      await cdp.detach();
    }
  });

  test('가로 화면과 글자 확대에서도 표지 비율과 버튼 노출을 유지한다', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await openCover(page);
    await expectCoverAndActions(page);

    await page.addStyleTag({ content: 'html { font-size: 150%; }' });
    await expectCoverAndActions(page);
    await page.getByRole('button', { name: '목차', exact: true }).click();
    await expect(page.locator('#book-toc:popover-open')).toBeInViewport({
      ratio: 0.99,
    });
    await page.keyboard.press('Escape');

    await page.setViewportSize({ width: 390, height: 730 });
    await expectCoverAndActions(page);
  });
});
