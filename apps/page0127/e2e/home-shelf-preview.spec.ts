import { expect, type Page, test } from '@playwright/test';

const PENDING_KEY = 'page0127:pending-shelf';

const readPending = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), PENDING_KEY);

test('다른 브라우저에서 선택한 책 복원 후에도 원래 책 정보로 돌아갈 목적지를 유지한다', async ({
  page,
  browser,
}) => {
  // 홈에서 랭킹이 빠져(2026-10-25 홈 개편) 책 정보 링크는 전체 도서에서 찾는다
  await page.goto('/books/all');
  const link = page.locator('a[href^="/books/info/"]').first();
  await expect(link).toBeVisible();
  const path = await link.getAttribute('href');
  await page.goto(path!);
  await page.getByRole('button', { name: '읽고 싶어요', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?shelf=/);
  expect(new URL(page.url()).searchParams.get('redirect')).toBe(path);
  const fresh = await browser.newContext();
  try {
    const external = await fresh.newPage();
    await external.goto(page.url());
    await expect(
      external.getByText(/고른 1권이 내 서재에 바로 꽂혀요/)
    ).toBeVisible();
    await expect
      .poll(
        async () =>
          JSON.parse((await readPending(external)) ?? '{}').books?.[0]?.status
      )
      .toBe('want_to_read');
    expect(new URL(external.url()).searchParams.get('redirect')).toBe(path);
  } finally {
    await fresh.close();
  }
});

test('비회원은 이전 맛보기 주소로 와도 문장 노트와 체험을 보지 않고 보관 중인 기록은 유지한다', async ({
  page,
}) => {
  const pending = JSON.stringify({ books: [], goal: { target: 12 } });
  await page.addInitScript(
    ({ key, pending }) => localStorage.setItem(key, pending),
    { key: PENDING_KEY, pending }
  );
  await page.goto('/?from=taste_test#book-ch-pick');
  await expect(
    page.getByRole('heading', { name: '한 권씩, 내 서재가 자라요' })
  ).toBeVisible();
  await expect(page.locator('main h2')).toHaveText([
    '한 권씩, 내 서재가 자라요',
    '책 이야기',
    '독서 놀이터',
    '전시·도서전 일정',
    '내 책으로 즐기기',
    '함께 읽기',
  ]);
  await expect(page.locator('main')).not.toContainText(
    /오늘의 햇살|문장 노트|당신의 첫인상|당신의 인생책/
  );
  expect(await readPending(page)).toBe(pending);
});
