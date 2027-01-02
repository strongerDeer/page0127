import { expect, test } from '@playwright/test';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  reducedMotion: 'reduce',
});

for (const path of ['/', '/sentence']) {
  test(`${path} 첫 화면에서 앱이 준비되기 전에 당근을 눌러도 한 번만 뽑는다`, async ({
    page,
  }) => {
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });
    let draws = 0;
    await page.route('**/_next/static/**/*.js*', async (route) => {
      await ready;
      await route.continue();
    });
    await page.route('**/api/sentence/today?*', async (route) => {
      draws++;
      await route.fulfill({
        json: {
          sentence: {
            sentence_id: '12345678-1234-1234-1234-123456789012',
            text: '검수용 첫 문장입니다.',
            book_title: '검수 도서',
            author: '저자',
            isbn: null,
            cover_image: null,
          },
          bookHref: null,
        },
      });
    });
    try {
      await page.goto(path, { waitUntil: 'commit' });
      const start = page
        .locator(
          path === '/'
            ? 'a[data-sentence-start]'
            : 'button[data-sentence-start]'
        )
        .first();
      await expect(start).toBeVisible();
      const box = (await start.boundingBox())!;
      // 홈 당근은 아래가 표지에 가려지므로 위쪽을 누른다.
      for (let i = 0; i < 2; i++)
        await page.touchscreen.tap(
          box.x + box.width / 2,
          box.y + box.height * 0.25
        );
      await expect(
        page.getByText('문장을 여는 중이에요', { exact: true }).first()
      ).toBeVisible();
      expect(draws).toBe(0);
    } finally {
      release();
    }
    await expect(page.locator('#sentence-quote')).toContainText(
      '검수용 첫 문장입니다.',
      { timeout: 15000 }
    );
    expect(draws).toBe(1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    if (path === '/') {
      expect(new URL(page.url()).pathname).toBe('/');
      await expect(page.locator('#book-cover #sentence-quote')).toBeVisible();
      await page.getByRole('button', { name: '표지로 돌아가기' }).click();
      await expect(page.locator('a[data-sentence-start]')).toBeVisible();
    }
  });
}
