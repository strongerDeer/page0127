import { expect, test } from '@playwright/test';

const book = {
  isbn: '9780000000002',
  title: '신청 테스트 도서',
  author: '테스트 저자',
  source: 'yes24',
};

test('로그인 후 고른 책으로 돌아오고 신청이 끝나면 새로고침해도 선택이 남지 않는다', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const posts: unknown[] = [];
  await page.route('**/api/auth/shell', (route) =>
    route.fulfill({ json: null })
  );
  await page.route('**/api/books/search?*', (route) =>
    route.fulfill({ json: { items: [book], totalResults: 1 } })
  );
  await page.route(`**/api/books/detail?isbn=${book.isbn}`, (route) =>
    route.fulfill({ json: book })
  );
  await page.route('**/api/stories/map-requests', (route) => {
    if (route.request().method() !== 'POST') return route.fulfill({ json: [] });
    posts.push(route.request().postDataJSON());
    return route.fulfill({ json: { duplicate: posts.length > 1 } });
  });

  const form = page.locator('#map-request');
  const search = form.getByRole('searchbox', { name: '신청할 책 검색' });
  const select = form.getByRole('button', { name: `${book.title} 선택` });
  const submit = form.getByRole('button', { name: '인물관계도 신청하기' });
  // 빈 목록에서는 서버가 검색창을 먼저 그린다. URL 필터가 적용된 뒤 입력한다.
  const maps = page
    .getByRole('group', { name: '책 이야기 보기' })
    .getByRole('button', { name: /인물관계도/ });
  await page.goto('/blog?view=maps', { waitUntil: 'domcontentloaded' });
  await expect(maps).toHaveAttribute('aria-pressed', 'true');
  await search.fill(book.title);
  await select.click();
  const login = form.getByRole('link', { name: '로그인하고 신청하기' });
  const href = await login.getAttribute('href');
  const redirect = new URL(href!, page.url()).searchParams.get('redirect');
  expect(redirect).toBe(`/blog?view=maps&request=${book.isbn}#map-request`);

  // 외부 로그인 없이 로그인 링크에 담긴 실제 복귀 주소로 이동한다.
  await page.context().addCookies([
    {
      name: 'sb-fixture-auth-token',
      value: 'mock',
      url: new URL(page.url()).origin + '/',
    },
  ]);
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'mock', email: 'test@example.invalid' } })
  );
  await page.goto(redirect!, { waitUntil: 'domcontentloaded' });
  await expect(submit).toBeVisible();
  await expect(form).toContainText(book.title);
  await expect(select).toHaveCount(0);
  expect(posts).toHaveLength(0);
  await submit.click();
  await expect(form).toContainText('신청을 받았어요');
  expect(posts).toEqual([{ isbn: book.isbn }]);
  await expect(search).toHaveValue('');
  await expect(form).not.toContainText(book.title);
  await expect(page).toHaveURL(/\/blog\?view=maps$/);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(maps).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('button', { name: '내 신청 목록', exact: true })
  ).toBeVisible();
  await expect(search).toHaveValue('');
  await expect(submit).toHaveCount(0);
  await search.fill(book.title);
  await select.click();
  await submit.click();
  await expect(form).toContainText('이미 신청하신 책이에요.');
  await expect(search).toHaveValue('');
  await expect(form).not.toContainText(book.title);
});
