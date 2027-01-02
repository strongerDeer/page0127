import { expect, test } from '@playwright/test';

for (const width of [320, 390, 640, 768, 1280]) {
  test(
    '홈 표지 비율과 펼침, 하단 메뉴 여백 ' + width + 'px',
    async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      const cover = page.locator('[data-cover-book]');
      const rect = await cover.boundingBox();
      expect(rect!.width / rect!.height).toBeCloseTo(0.7, 2);
      const open = page.getByRole('button', { name: '책 펼치기' });
      await expect(cover.locator('a[data-sentence-start]')).toBeVisible();
      await open.click();
      const close = page.getByRole('button', { name: '표지로 돌아가기' });
      await expect(close).toBeFocused();
      await expect(
        page.getByRole('link', { name: '공식 서재 둘러보기' })
      ).toHaveAttribute('href', '/page0127/room');
      if (width >= 640)
        await expect(
          page.getByRole('button', { name: '앞표지 덮기' })
        ).toBeInViewport({ ratio: 0.99 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBeLessThanOrEqual(width);
      await page.keyboard.press('Escape');
      await expect(open).toBeFocused();
      await page.evaluate(() =>
        scrollTo(0, document.documentElement.scrollHeight)
      );
      const legal = page.getByRole('link', { name: '이용약관' }).last();
      await expect(legal).toBeInViewport({ ratio: 0.98 });
      if (width < 640) {
        const bar = page.getByRole('navigation', { name: '하단 탭 메뉴' });
        const last = await page
          .getByRole('link', { name: '유튜브' })
          .last()
          .boundingBox();
        expect(last!.y + last!.height).toBeLessThanOrEqual(
          (await bar.boundingBox())!.y + 1
        );
      }
      await page.getByRole('link', { name: '맨 위로' }).click();
      await expect(open).toBeInViewport();
    }
  );
}
test('작은 화면에서 도서 검색을 열고 닫아도 표지가 유지된다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '도서 검색' }).click();
  const search = page.getByRole('dialog', { name: '도서 검색' });
  await search.getByRole('button', { name: /닫기/ }).click();
  await expect(search).toBeHidden();
  await expect(page.getByRole('button', { name: '책 펼치기' })).toBeVisible();
});
