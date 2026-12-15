import { expect, test } from '@playwright/test';

import { findLibraryPath } from './helpers';

/**
 * 공개 서재 — 비로그인 방문자에게 가입 길을 연다.
 * 공유 링크로 들어온 사람이 실제 유입인데, 예전엔 "나도 만들기" 류의 길이 하나도 없었다.
 *
 * 서재 아이디는 DB 마다 달라(로컬·개발·운영) 사이트맵에서 하나를 고른다(helpers.ts).
 */

test('비로그인 방문자는 케미 대신 "나는?" 배너로 독서 성향 테스트에 간다', async ({
  page,
}) => {
  const path = await findLibraryPath(page);
  test.skip(!path, '이 DB 에는 공개 서재가 없다');
  await page.goto(path!);

  await page.getByRole('region', { name: '나도 내 책장 만들기' }).waitFor();
  // 2026-12-03 HJ: 비로그인에겐 오른쪽 배너가 "나는?" 한 장 — 케미 배너는 로그인한 사람에게만
  await expect(page.getByRole('region', { name: '독서 궁합' })).toHaveCount(0);
  const meBanner = page.getByRole('region', { name: '1분 맛보기' });
  await expect(meBanner).toHaveCount(1);
  await expect(
    meBanner.getByRole('link', { name: /테스트 하기/ })
  ).toHaveAttribute('href', '/taste-test?from=library_taste');

  // 케미 안내 화면 자체는 공유 링크로 바로 들어오는 사람을 위해 그대로 —
  // 로그인 화면을 한 번 더 거치지 않고, 안내 화면에서 바로 소셜 로그인(2026-12-03)
  await page.goto(`${path}/compatibility`);
  if (await page.getByRole('heading', { name: /나의 독서 궁합/ }).count()) {
    await expect(page.getByRole('button', { name: /구글/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /카카오/ })).toBeVisible();
  }
  await page.goto(path!);

  // 페이지 끝 배너
  const banner = page.getByRole('region', { name: '나도 내 책장 만들기' });
  await expect(banner).toBeVisible();
  await expect(
    banner.getByRole('link', { name: /내 책장 만들기/ })
  ).toHaveAttribute('href', '/login');
});

test('방문자는 전체 서재부터 보고, 연도를 고르면 독서 캘린더가 나온다 — 비공개 책 펼치기는 없다', async ({
  page,
}) => {
  const path = await findLibraryPath(page);
  test.skip(!path, '이 DB 에는 공개 서재가 없다');
  await page.goto(path!);

  // 기본 탭 = 전체 — 방문자(HJ, 2026-11-24)·주인(HJ, 2026-12-01) 같다
  const allTab = page.getByRole('button', { name: '전체', exact: true });
  await expect(allTab).toHaveAttribute('aria-pressed', 'true');

  // 연도로 들어가면 캘린더 — 연도 탭은 폰에선 셀렉트라 주소로 바로 연다
  await page.goto(`${path!}?year=${new Date().getFullYear()}`);
  await expect(
    page.getByRole('heading', { name: '독서 캘린더' })
  ).toBeVisible();
  // 월을 넘겨도 요약이 남는다 (예전엔 넘기면 API 응답 검사 버그로 항상 0권)
  await page.getByRole('button', { name: '이전 달' }).click();
  await expect(page.getByText(/^\d+월 \d+권 완독/)).toBeVisible();

  await expect(page.getByText('나만 보는 비공개 책')).toHaveCount(0);
});

test('모바일 전체 보기에서 기록과 취향 바로가기로 화면 밖 내용을 불러온다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 760 });
  const path = await findLibraryPath(page);
  test.skip(!path, '이 DB 에는 공개 서재가 없다');
  await page.goto(path!);
  await page.getByRole('region', { name: '나도 내 책장 만들기' }).waitFor();
  test.skip(
    await page.getByText('아직 꽂힌 책이 없어요').isVisible(),
    '빈 서재'
  );
  const nav = page.getByRole('navigation', { name: '서재 바로가기' });
  await expect(nav).toBeVisible();

  const calendar = page.getByRole('heading', { name: '독서 캘린더' });
  const balance = page.getByRole('heading', { name: '지금까지 독서 균형' });
  await expect(balance).toHaveCount(0);
  await nav.getByRole('link', { name: '취향' }).click();
  await expect(balance).toBeVisible();
  await expect(page.locator('#library-taste-heading')).toBeInViewport();
  await nav.getByRole('link', { name: '기록' }).click();
  await expect(calendar).toBeInViewport();
  await page.getByRole('button', { name: '이전 달' }).click();
  await expect(page.getByText(/^\d+월 \d+권 완독/)).toBeVisible();

  // 바로가기로 아래를 먼저 봤더라도 책장으로 돌아오면 검색과 보기가 동작한다.
  await nav.getByRole('link', { name: '서재' }).click();
  const list = page.locator('#library-shelf');
  await list.locator('section').last().scrollIntoViewIfNeeded();
  await expect(list.locator('[aria-label="책장 보기"]')).toBeVisible();
});
