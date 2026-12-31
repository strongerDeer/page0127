import { expect, test } from '@playwright/test';

const book = {
  isbn: '9780000000002',
  title: '서점 결과 보충 검수',
  author: '검수 저자',
  source: 'yes24',
  coverImage: '',
};

test('서점 미리보기는 원본 조회 제한 후에도 뒤쪽 결과를 이어서 확인한다', async ({
  page,
}) => {
  const query = '서점미리보기페이징검수';
  const windows: number[] = [];
  await page.route('**/api/books/search?*', (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get('query') !== query) return route.continue();
    const window = Number(params.get('page'));
    windows.push(window);
    return route.fulfill({
      json: {
        items: window === 4 ? [book] : [],
        totalResults: 31,
        page: window,
      },
    });
  });
  await page.goto('/books/all?' + new URLSearchParams({ q: query }));

  const preview = page.getByRole('region', { name: '서점(yes24)에서 찾은 책' });
  const check = preview.getByRole('button', { name: '검색 결과 더 확인' });
  await expect(check).toBeVisible();
  expect(windows).toEqual([1, 2, 3]);
  await expect(preview).not.toContainText('찾지 못했어요.');
  await expect(
    preview.getByRole('link', { name: '서점에서 더 찾아보기' })
  ).toBeVisible();

  await check.click();
  await expect(preview).toContainText(book.title);
  await expect(check).toHaveCount(0);
  await expect(
    preview.getByRole('link', { name: '추가', exact: true })
  ).toHaveAttribute(
    'href',
    '/books/add?' +
      new URLSearchParams({
        isbn: book.isbn,
        title: book.title,
      })
  );
  expect(windows).toEqual([1, 2, 3, 4]);
});
