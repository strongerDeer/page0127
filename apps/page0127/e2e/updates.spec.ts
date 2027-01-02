import { expect, test } from '@playwright/test';

/**
 * 홈(소개를 합친 첫 화면)과 공지·업데이트 페이지 — 2026-10-25 홈 개편.
 * 연출은 홈이, 평평한 설명은 /about 이, 배포 이력은 /updates 가 맡는다.
 */

test('홈 첫 화면 제목이 JS 를 기다리지 않고 보이고, h1 은 하나다', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', {
      level: 1,
    })
  ).toBeVisible();
  await expect(page.locator('h1')).toHaveCount(1);
});

test('홈 표지에서 첫 책 등록과 독서 성향 테스트를 시작한다', async ({
  page,
}) => {
  await page.goto('/');
  const cover = page.locator('#book-cover');
  await expect(
    cover.getByRole('link', { name: /내 서재 만들기/ })
  ).toHaveAttribute('href', '/login?redirect=%2Fbooks%2Fadd');
  const coverTest = cover.getByRole('link', { name: /독서 성향 테스트/ });
  const playgroundTest = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: '독서 놀이터' }) })
    .getByRole('link', { name: /독서 성향 테스트/ });
  await expect(coverTest).toHaveAttribute(
    'href',
    '/taste-test?from=home_cover_taste'
  );
  await expect(playgroundTest).toHaveAttribute(
    'href',
    '/taste-test?from=home_journal_taste'
  );
  await coverTest.click();
  await expect(page).toHaveURL(/\/taste-test\?from=home_cover_taste$/);
  await expect(
    page.getByRole('heading', { name: '나는 어떤 책장일까?' })
  ).toBeVisible();
});

test('홈 표지 띠에 깨진 이미지가 보이지 않는다', async ({ page }) => {
  // 원본 주소가 죽은 표지는 칸째로 빠져야 한다(SafeCover)
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const broken = await page.evaluate(
    () =>
      [...document.querySelectorAll('img')].filter(
        (img) => img.complete && img.naturalWidth === 0 && img.checkVisibility()
      ).length
  );
  expect(broken).toBe(0);
});

test('상단 메뉴에는 홈·소개가 없다 — 로고가 홈이다(데스크톱)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: '주요 메뉴' });
  await expect(nav.getByRole('link')).toHaveText([
    /^책 이야기/,
    '전체 도서',
    '공식 서재',
    /^둘러보기/,
  ]);
});

test('푸터에서 공지·업데이트로 갈 수 있다', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: '푸터 링크' })
    .getByRole('link', { name: '공지·업데이트' })
    .click();
  await expect(page).toHaveURL(/\/updates$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    '계속 자라는 중.'
  );
});

test('정책 공지와 기능 업데이트를 따로 볼 수 있고 정책 문서로 이어진다', async ({
  page,
}) => {
  await page.goto('/updates#policy-notice-2027-01-01');
  const notices = page.getByRole('region', { name: '공지사항' });
  const updates = page.getByRole('region', { name: '기능 업데이트' });
  const details = notices.locator('details');
  const summary = details.locator('summary');
  await expect(summary).toContainText('약관·개인정보처리방침 변경');
  await expect(notices.locator('time')).toHaveAttribute(
    'datetime',
    '2027-01-01'
  );
  await expect(
    notices.getByText(/책 정보와 평가를 OpenAI에 보내요/)
  ).toBeHidden();
  await summary.press('Enter');
  await expect(details).toHaveAttribute('open', '');
  await expect(notices).toContainText('책 정보와 평가를 OpenAI에 보내요');
  await expect(notices).toContainText(
    '문장 노트에 저장한 문장은 AI 분석에 보내지 않아요'
  );
  await expect(updates).not.toContainText('약관·개인정보처리방침 변경');
  await expect(updates).toContainText('자라는 서재에서 방을 꾸며요');
  await expect(updates).toContainText('방명록을 받아요');
  await expect(updates).toContainText('독서 빙고판을 채워요');
  await expect(updates).toContainText('서재 배지를 받아요');
  await updates.locator('summary').click();
  await expect(updates.getByText('개인정보처리방침을 고쳤어요')).toBeVisible();

  for (const [name, href] of [
    ['이용약관', '/terms'],
    ['개인정보처리방침', '/privacy'],
  ] as const) {
    if ((await details.getAttribute('open')) === null) await summary.click();
    const link = notices.getByRole('link', { name });
    await expect(link).toHaveAttribute('href', href);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(
      page.getByRole('heading', {
        name: 'AI 분석 변경 안내 · 2027년 1월 1일 시행',
      })
    ).toBeVisible();
    await page.goBack();
  }
});

test('서비스 소개(/about)는 정의 문장과 자주 묻는 질문을 보여 준다', async ({
  page,
}) => {
  await page.goto('/about');
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('page0127.');
  await expect(
    page.getByRole('heading', { name: '자주 묻는 질문' })
  ).toBeVisible();
});
