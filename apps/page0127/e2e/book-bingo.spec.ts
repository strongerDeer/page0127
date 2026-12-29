import { expect, test } from '@playwright/test';

test('비회원이 배너로 들어와 한 줄을 완성하고 PNG를 저장한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  // 실제 참여 통계에 테스트 방문이나 저장을 남기지 않는다.
  const events: unknown[] = [];
  await page.route('**/api/book-bingo', (route) => {
    events.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  await page.goto('/book-bingo?from=banner', { waitUntil: 'domcontentloaded' });
  const board = page
    .locator('section[data-clarity-mask="true"]')
    .filter({ has: page.getByRole('heading', { level: 1 }) });
  const tiles = board.locator('button[aria-pressed]');
  await expect(tiles).toHaveCount(16);
  const boxes = await tiles.evaluateAll((buttons) =>
    buttons.map((button) => {
      const { width, height, left, top } = button.getBoundingClientRect();
      return { width, height, left, top };
    })
  );
  for (const tile of boxes)
    expect(Math.abs(tile.width - tile.height)).toBeLessThan(1);
  const horizontalStep = boxes[1].left - boxes[0].left;
  const verticalStep = boxes[4].top - boxes[0].top;
  expect(Math.abs(horizontalStep - verticalStep)).toBeLessThan(1);
  await expect
    .poll(() => events)
    .toContainEqual(
      expect.objectContaining({
        source: 'banner',
        selection: null,
        download: null,
      })
    );
  for (let i = 0; i < 4; i++) await tiles.nth(i).click();
  const line = board.locator('svg[viewBox="0 0 400 400"] line');
  await expect(line).toHaveCount(1);
  await expect(line).toHaveAttribute('stroke', '#19b99c');
  await expect(line).toHaveCount(0);
  await expect(board.getByText('1 빙고', { exact: true })).toBeVisible();
  await board.getByRole('button', { name: '이미지 저장' }).click();
  const save = board.getByRole('link', { name: 'PNG 저장' });
  await expect(save).toBeVisible();
  const download = page.waitForEvent('download');
  await save.click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('page0127-reading-moments.png');
  expect(await file.failure()).toBeNull();
  await expect
    .poll(() => events)
    .toContainEqual(
      expect.objectContaining({
        source: 'banner',
        selection: 15,
        download: expect.any(String),
      })
    );
});
