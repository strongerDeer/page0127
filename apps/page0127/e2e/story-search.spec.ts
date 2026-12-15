import { expect, test } from '@playwright/test';

test('책 이야기 검색을 열고 닫아도 인물관계도 필터가 유지된다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/blog?view=maps', { waitUntil: 'domcontentloaded' });
  const maps = page
    .getByRole('group', { name: '책 이야기 보기' })
    .getByRole('button', { name: /인물관계도/ });
  const open = page.getByRole('button', { name: '책 이야기 검색 열기' });
  const field = page.getByRole('searchbox', { name: '책 이야기 검색' });
  await expect(maps).toHaveAttribute('aria-pressed', 'true');
  await expect(field).toBeHidden();
  await open.click();
  await expect(field).toBeFocused();
  await field.fill('안진진');
  await field.press('Escape');
  await expect(open).toBeFocused();
  await expect(field).toBeHidden();
  await expect(page).toHaveURL(/\/blog\?view=maps$/);

  await page.goto('/blog?view=maps&q=안진진', {
    waitUntil: 'domcontentloaded',
  });
  await expect(field).toHaveValue('안진진');
  await expect(field).not.toBeFocused();
  await page.getByRole('button', { name: '책 이야기 검색 닫기' }).click();
  await expect(field).toBeHidden();
  await expect(maps).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\/blog\?view=maps$/);
});

test('PC는 검색창을 항상 표시하고 검색어만 지운다', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/blog?view=maps', { waitUntil: 'domcontentloaded' });
  const field = page.getByRole('searchbox', { name: '책 이야기 검색' });
  const toggle = page.getByRole('button', {
    name: /책 이야기 검색 (열기|닫기)/,
  });
  await expect(
    page.getByRole('button', { name: /^인물관계도 \d+$/ })
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle).toBeHidden();
  await expect(field).toBeVisible();
  await field.fill('안진진');
  await field.press('Enter');
  await expect
    .poll(() => new URL(page.url()).searchParams.get('q'))
    .toBe('안진진');
  await page.getByRole('button', { name: '책 이야기 검색어 지우기' }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('');
  await field.fill('디킨스');
  await field.press('Escape');
  await expect(field).toBeVisible();
  await expect(field).toHaveValue('');
  await expect(page).toHaveURL(/\/blog\?view=maps$/);
});
