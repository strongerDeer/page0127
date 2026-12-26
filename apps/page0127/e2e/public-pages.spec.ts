import { expect, test } from '@playwright/test';

/**
 * 공개 페이지 렌더링 smoke test
 *
 * 인증 없이 접근 가능한 페이지가 정상적으로 뜨는지 확인한다.
 * "앱이 부팅되고 주요 페이지가 렌더된다"를 보장하는 최소 안전망.
 */

test('랜딩 페이지가 로드된다', async ({ page }) => {
  await page.goto('/');

  // 표지·맛보기 등 일부 섹션은 데이터에 의존하지만,
  // 첫 화면 제목(h1)은 데이터 없이 항상 렌더되므로 안정적인 앵커로 쓴다.
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    '읽은 책을 꽂아 두면'
  );
});

test('로그인 페이지에 소셜 로그인 버튼이 모두 보인다', async ({ page }) => {
  await page.goto('/login');

  // ⚠️ 문구는 src/features/auth/model/providers.tsx 가 정한다.
  //    거기서 label 을 바꾸면 이 테스트도 같이 고쳐야 한다 —
  //    실제로 '구글로 계속하기'로 바꿨을 때 이 테스트가 잡아냈다.
  await expect(
    page.getByRole('button', { name: /카카오 로그인/ })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /구글로 계속하기/ })
  ).toBeVisible();
});

test('문의 페이지에 카카오톡 문의 링크가 보인다', async ({ page }) => {
  await page.goto('/contact');

  // 카카오 오픈채팅으로 연결되는 외부 링크
  const kakaoLink = page.getByRole('link', { name: /카카오톡으로 문의하기/ });
  await expect(kakaoLink).toBeVisible();
  await expect(kakaoLink).toHaveAttribute('href', /open\.kakao\.com/);
});

test('모바일에서 긴 검색어의 빈 결과가 가로로 넘치지 않는다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const query = 'qa_no_such_book_20261024'.repeat(3);
  await page.goto(`/books/all?q=${encodeURIComponent(query)}`);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1 })).toContainText(query);
  await expect(
    main.getByText('0권을 찾았어요.', { exact: true })
  ).toBeVisible();
  // 0건이어도 막다른 화면이 아니다 — 서점(yes24) 결과 섹션이 이어진다
  await expect(main.getByText(/기록된 .* 책은 아직 없어요/)).toBeVisible();
  await expect(
    main.getByRole('heading', { name: '서점(yes24)에서 찾은 책' })
  ).toBeVisible();
  expect(
    await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }))
  ).toEqual({ scroll: 390, client: 390 });
});

test('통합 둘러보기 방문자', async ({ page }) => {
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/books/all');
    await expect(page.getByRole('link', { name: '책 이야기순' })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width);
    const nav = page.getByRole('navigation', {
      name: width < 1024 ? '하단 탭 메뉴' : '주요 메뉴',
    });
    await expect(nav.getByRole('link')).toHaveText([
      /책 이야기/,
      '전체 도서',
      ...(width < 1024 ? ['책 등록'] : []),
      '공개 서재',
      /둘러보기/,
    ]);
    await nav.getByRole('link', { name: /둘러보기/ }).click();
    await expect(
      page.getByRole('heading', { name: '둘러보기', exact: true })
    ).toBeVisible();
    const main = page.getByRole('main');
    await expect(main.getByRole('link', { name: '공식 서재' })).toHaveAttribute(
      'href',
      '/page0127'
    );
    await expect(main.locator('a[href="/book-calendar"]')).toBeVisible();
    await expect(main.locator('a[href="/blog?view=maps"]')).toBeVisible();
    await expect(
      page.getByRole('link', { name: '책 등록', exact: true })
    ).toHaveCount(width < 1024 ? 1 : 0);
    await expect(nav.getByRole('link', { name: '공개 서재' })).toHaveAttribute(
      'href',
      '/page0127'
    );
    if (width < 1024) {
      await expect(nav.getByRole('link', { name: '책 등록' })).toHaveAttribute(
        'href',
        '/login?redirect=%2Fbooks%2Fadd'
      );
    }
    await expect(main.locator('a[href="/settings"]')).toHaveCount(0);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width);
    if (process.env.QA_OUT)
      await page.screenshot({
        path: process.env.QA_OUT + '/guest-' + width + '.png',
        style: 'nextjs-portal{display:none!important}',
      });
  }
  await page
    .getByRole('link', { name: '온라인 필사 어린 왕자 필사하기' })
    .click();
  await expect(page).toHaveURL(/\/typing\/little-prince/);
  await page.getByRole('link', { name: '둘러보기' }).click();
  await expect(page).toHaveURL(/\/books\/discover/);
});

test('방문자는 가운데 책 등록을 눌러 로그인 후 등록을 이어갈 수 있다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/books/discover');
  await page
    .getByRole('navigation', { name: '하단 탭 메뉴' })
    .getByRole('link', { name: '책 등록' })
    .click();
  await expect(
    page.getByText('로그인하면 바로 책을 등록할 수 있어요.')
  ).toBeVisible();
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/books/add');
});
test('모바일 헤더에서 책 검색창을 열고 검색할 수 있다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const trigger = page.getByRole('button', { name: '도서 검색', exact: true });
  await trigger.click();
  const search = page.getByRole('dialog', { name: '도서 검색' });
  const input = search.getByRole('searchbox', {
    name: '제목·저자·출판사로 검색',
  });
  await expect(input).toBeFocused();
  await expect(page).toHaveURL('/');

  await page.keyboard.press('Escape');
  await expect(search).not.toBeVisible();
  await expect(trigger).toBeFocused();

  await trigger.click();
  const query = '모바일 검색 확인 20261026';
  await input.fill(query);
  await search.getByRole('button', { name: '검색', exact: true }).click();
  await expect(page).toHaveURL(/\/books\/all\?q=/);
  expect(new URL(page.url()).searchParams.get('q')).toBe(query);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(query);
});

test('오늘의 문장은 첫 화면의 종이 질감을 한 번만 미리 받는다', async ({
  page,
}) => {
  const grain = '/sentence/grain.webp';
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === grain) requests.push(request.url());
  });
  await page.goto('/sentence');
  await expect(
    page.locator(`head link[rel="preload"][as="image"][href="${grain}"]`)
  ).toHaveAttribute('fetchpriority', 'high');
  expect(requests).toHaveLength(1);
});

test('모바일 캐럴의 눈은 배경을 다시 그리지 않고 이동하며 동작 줄이기 설정을 따른다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/typing/christmas-carol');
  const hero = page.locator('section[data-theme="dickens"]');
  const snowMotion = () =>
    hero.evaluate((section) =>
      section
        .getAnimations({ subtree: true })
        .filter(
          (animation) =>
            animation instanceof CSSAnimation &&
            animation.animationName.includes('snowFall')
        )
        .map((animation) => {
          const effect = animation.effect as KeyframeEffect;
          return effect
            .getKeyframes()
            .every((frame) => frame.transform && !frame.backgroundPosition);
        })
    );
  await expect.poll(snowMotion).toEqual([true, true]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(snowMotion).toEqual([]);
  await hero.getByRole('button', { name: '필사 시작하기' }).click();
  await page.getByRole('option', { name: /English/ }).click();
  await expect(
    page.getByRole('listbox', { name: '필사 방식 고르기' })
  ).toBeVisible();
});

test('추천 필사 배너 순환과 캐럴 진입', async ({ page }) => {
  await page.goto('/books/discover');
  const banner = page.getByRole('region', { name: '추천 필사 작품' });
  const slide = banner.getByRole('link');
  const snap = async (name: string) => {
    if (process.env.QA_TYPING) {
      await page.waitForTimeout(850);
      await page.screenshot({
        path: process.env.QA_TYPING + '/' + name + '.png',
        style: 'nextjs-portal{display:none!important}',
      });
    }
  };
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(slide).toHaveCount(1);
    const first = await slide.getAttribute('href');
    await snap('first-' + width);
    await banner.getByRole('button', { name: '다음 작품' }).click();
    await expect(slide).not.toHaveAttribute('href', first!);
    const second = await slide.getAttribute('href');
    expect([first, second].sort()).toEqual([
      '/typing/christmas-carol',
      '/typing/little-prince',
    ]);
    await snap('second-' + width);
    await banner.getByRole('button', { name: '다음 작품' }).press('ArrowLeft');
    await expect(slide).toHaveAttribute('href', first!);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width);
  }
  if ((await slide.getAttribute('href')) !== '/typing/christmas-carol')
    await banner.getByRole('button', { name: '이전 작품' }).click();
  await expect(slide).toHaveAttribute('href', '/typing/christmas-carol');
  await slide.click();
  await expect(page).toHaveURL(/\/typing\/christmas-carol/);
});

test('PC 필사 추천은 본문 옆에서만 따라오고 닫을 수 있다', async ({ page }) => {
  await page.goto('/typing/little-prince');
  const rail = page.getByRole('complementary', { name: '다른 작품' });
  for (const width of [390, 1280, 1439, 1440, 1600]) {
    await page.setViewportSize({ width, height: 844 });
    if (width < 1440) {
      await expect(rail).toBeHidden();
      await expect(
        page.getByRole('heading', { name: '다른 작품도 필사해 보기' })
      ).toBeVisible();
    } else {
      await expect(rail).toBeVisible();
      const main = await page.locator('main > div').first().boundingBox();
      expect(main?.width).toBe(1024);
      expect((await rail.boundingBox())!.x).toBeGreaterThan(
        main!.x + main!.width
      );
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width);
  }
  await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
  const other = rail.getByRole('link');
  await expect(other).toBeInViewport();
  await expect(other).toHaveAttribute('href', '/typing/christmas-carol');
  if (process.env.QA_TYPING) {
    await rail.locator('img').evaluate((img: HTMLImageElement) => img.decode());
    await page.screenshot({
      path: process.env.QA_TYPING + '/rail.png',
      style: 'nextjs-portal{display:none!important}',
    });
  }
  await other.click();
  await expect(rail.getByRole('link')).toHaveAttribute(
    'href',
    '/typing/little-prince'
  );
  await rail.getByRole('button', { name: '다른 작품 배너 닫기' }).click();
  await expect(rail).toBeHidden();
  await expect(
    page.getByRole('heading', { name: '다른 작품도 필사해 보기' })
  ).toBeVisible();
});

test('공통 헤더에서 각 서비스 첫 화면과 둘러보기로 이동한다', async ({
  page,
}) => {
  await page.route('**/api/book-bingo', (route) =>
    route.fulfill({ status: 204 })
  );
  await page.setViewportSize({ width: 320, height: 720 });
  for (const [path, name, home] of [
    ['/book-bingo?from=toc', '독서인 빙고', '/book-bingo'],
    ['/typing/christmas-carol', '온라인 필사', '/typing/little-prince'],
    ['/sentence', '오늘의 문장', '/sentence'],
    ['/taste-test', '독서 성향 테스트', '/taste-test'],
    ['/book-calendar', '책 달력', '/book-calendar'],
  ]) {
    await page.goto(path);
    const header = page.getByRole('banner');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await expect(
      header.getByRole('link', { name: 'page0127. 홈으로' })
    ).toHaveAttribute('href', '/');
    await expect(
      header.getByRole('link', { name, exact: true })
    ).toHaveAttribute('href', home);
    const back = header.getByRole('link', { name: '둘러보기' });
    await expect(back).toHaveAttribute('href', '/books/discover');
    expect(
      await header.evaluate((el) => el.scrollWidth <= el.clientWidth)
    ).toBe(true);
    if (path.includes('bingo')) {
      await back.click();
      await expect(page).toHaveURL(/\/books\/discover$/);
    }
  }
});
