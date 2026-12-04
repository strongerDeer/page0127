import { expect, test } from '@playwright/test';

/**
 * 독서 성향 테스트(/taste-test) — 12문항을 끝까지 풀면 결과 주소로 가고,
 * 내 결과에는 꼬리표·"결과 저장하고 내 서재 시작하기"(→ 가입, 돌아와 결과 저장)가, 공유 링크(?a= 없음)에는 "나도 테스트 하기"가 보인다.
 */
test('12문항을 다 풀면 결과와 꼬리표가 나온다', async ({ page, browser }) => {
  await page.goto('/taste-test');
  await expect(
    page.getByRole('heading', { name: '나는 어떤 책장일까?' })
  ).toBeVisible();

  const question = page.locator('section[aria-labelledby="taste-q"]');
  for (let i = 0; i < 12; i++) {
    await expect(question.getByText(`${i + 1} / 12`)).toBeVisible();
    // 늘 첫 번째 보기
    await question.locator('button[aria-pressed]').first().click();
  }

  await page.waitForURL(/\/taste-test\/[a-z-]+\?a=\d{12}$/);
  await expect(page.getByText('나의 독서 성향')).toBeVisible();
  await expect(page.getByRole('list', { name: '나의 꼬리표' })).toContainText(
    '#별점은짜게'
  );
  await expect(
    page.getByRole('link', { name: /결과 저장하고 내 서재 시작하기/ })
  ).toHaveAttribute(
    'href',
    // 가입 → 온보딩 → 이 결과로 돌아와 기록에 담기(?claim=1)
    /^\/login\?redirect=%2Ftaste-test%2F[a-z-]+%3Fa%3D\d{12}%26claim%3D1$/
  );

  // 주소창을 그대로 복사해 받은 친구(다른 브라우저) — 꼬리표는 보이지만 주인 버튼은 없다(2026-12-04 HJ A안)
  const copied = page.url();
  const friend = await browser.newContext();
  const friendPage = await friend.newPage();
  await friendPage.goto(copied);
  await expect(friendPage.getByText('친구의 독서 성향')).toBeVisible();
  await expect(
    friendPage.getByRole('list', { name: '나의 꼬리표' })
  ).toContainText('#별점은짜게');
  await expect(
    friendPage.getByRole('link', { name: /나도 테스트 하기/ })
  ).toHaveCount(2);
  await expect(
    friendPage.getByRole('link', { name: /결과 저장하고 내 서재 시작하기/ })
  ).toHaveCount(0);
  await friend.close();

  // 공유받은 사람 — 같은 글, 내 꼬리표 없음, 테스트로 가는 버튼
  const shared = new URL(page.url());
  await page.goto(shared.pathname);
  await expect(page.getByRole('list', { name: '나의 꼬리표' })).toHaveCount(0);
  // 이름 바로 아래(첫 화면) + 맨 아래, 두 곳(2026-12-04 HJ A안)
  await expect(
    page.getByRole('link', { name: /나도 테스트 하기/ })
  ).toHaveCount(2);
  await expect(
    page.getByRole('link', { name: /나도 테스트 하기/ }).first()
  ).toBeInViewport();
});

test('푸는 도중 새로고침해도 같은 문항부터 이어 풀고, 고르면 다음 질문으로 포커스가 간다', async ({
  page,
}) => {
  await page.goto('/taste-test');
  const question = page.locator('section[aria-labelledby="taste-q"]');
  for (let i = 0; i < 3; i++) {
    await expect(question.getByText(`${i + 1} / 12`)).toBeVisible();
    await question.locator('button[aria-pressed]').first().click();
  }
  await expect(question.getByText('4 / 12')).toBeVisible();
  await expect(page.locator('#taste-q')).toBeFocused();

  await page.reload();
  await expect(
    page.locator('section[aria-labelledby="taste-q"]').getByText('4 / 12')
  ).toBeVisible();
});
