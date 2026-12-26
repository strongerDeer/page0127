import { expect, type Page, test } from '@playwright/test';

const cover = (page: Page) => page.locator('[data-cover-book]');

const openCover = async (page: Page) => {
  await page.goto('/#book-cover', { waitUntil: 'domcontentloaded' });
  await expect(
    page.locator('[data-book="on"] [data-book-page="cover"][data-book-current]')
  ).toBeVisible({ timeout: 15000 });
};

const expectCoverAndActions = async (page: Page) => {
  await expect
    .poll(async () => {
      const rect = await cover(page).boundingBox();
      return rect && rect.width / rect.height;
    })
    .toBeCloseTo(0.7, 2);
  for (const name of ['내 책장 만들어 보기', '어떻게 쓰나요?']) {
    const action = page.getByRole('link', { name, exact: true });
    await expect(action).toBeInViewport({ ratio: 0.99 });
    await action.click({ trial: true });
  }
};

const dispatchSwipe = async (
  page: Page,
  [startY, ...moves]: number[],
  onMove?: (y: number) => Promise<void>
) => {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 32, y: startY }],
    });
    for (const y of moves) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: 32, y }],
      });
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      );
      await onMove?.(y);
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  } finally {
    await cdp.detach();
  }
};

const swipeCover = async (
  page: Page,
  duringSwipe?: () => Promise<void>,
  endY = 80
) => {
  // 여백에서 한 번 밀어 링크와 무관하게 표지 쪽의 스크롤 전달을 확인한다.
  const points = [460];
  for (let y = 410; y >= endY; y -= 45) points.push(y);
  await dispatchSwipe(page, points, async (y) => {
    if (y === 320) await duringSwipe?.();
  });
  await expect(
    page.locator('[data-book-page="why"][data-book-current]')
  ).toBeVisible();
  await expect(page.locator('[data-book-page="cover"]')).toBeHidden();
};

const watchFirstCoverScroll = async (page: Page) => {
  const book = page.locator('[data-book="on"]');
  await book.evaluate((node) => {
    const coverPage = node.querySelector('[data-book-page="cover"]')!;
    const initialScroll = window.scrollY;
    const onScroll = () => {
      if (window.scrollY === initialScroll) return;
      window.removeEventListener('scroll', onScroll);
      node.dataset.coverAtFirstScroll = getComputedStyle(coverPage).visibility;
    };
    window.addEventListener('scroll', onScroll);
  });
  return book;
};

test.describe('모바일 홈 표지', () => {
  test.use({ isMobile: true, hasTouch: true });

  test('당근과 메뉴는 책 소리를 시작하지 않고 첫 스와이프는 한 번만 준비한다', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 750 });
    await page.addInitScript(() => {
      const resume = AudioContext.prototype.resume;
      let calls = 0;
      AudioContext.prototype.resume = function () {
        document.documentElement.dataset.audioResumes = String(++calls);
        return resume.call(this);
      };
    });
    await openCover(page);
    const html = page.locator('html');
    await page.getByRole('button', { name: '도서 검색' }).tap();
    const close = page
      .getByRole('dialog', { name: '도서 검색' })
      .getByRole('button', { name: /닫기/ });
    await expect(close).toBeVisible();
    expect(await html.getAttribute('data-audio-resumes')).toBeNull();
    await close.tap();
    await expect(page.getByRole('dialog')).toBeHidden();

    // 당근 가운데는 표지 뒤에 가려진다. 보이는 잎 부분을 누른다.
    await cover(page)
      .locator('a[href="/sentence"]')
      .tap({
        position: { x: 20, y: 10 },
      });
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await html.getAttribute('data-audio-resumes')).toBeNull();
    await page.goBack();
    await expect(page.getByRole('dialog')).toBeHidden();
    await swipeCover(page);
    await expect(html).toHaveAttribute('data-audio-resumes', '1');
  });

  test('320px 모바일에서 첫 스와이프로 책이 펼쳐진다', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await openCover(page);
    await expectCoverAndActions(page);
    await swipeCover(page);
  });

  test('짧은 손가락 스와이프에서 표지가 먼저 열리고 한 장만 이동한다', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 670 });
    await openCover(page);

    const book = await watchFirstCoverScroll(page);

    await swipeCover(page, undefined, 410);
    await expect(book).toHaveAttribute('data-cover-at-first-scroll', 'hidden');
  });

  test('첫 6px 위쪽 움직임을 브라우저 스크롤보다 먼저 처리한다', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 670 });
    await openCover(page);

    const firstMovePrevented = await page
      .locator('[data-book-page="cover"]')
      .evaluate((target) => {
        const emit = (type: string, y: number) => {
          const touches =
            type === 'touchend'
              ? []
              : [new Touch({ identifier: 0, target, screenX: 32, screenY: y })];
          return !target.dispatchEvent(
            new TouchEvent(type, { touches, bubbles: true, cancelable: true })
          );
        };
        emit('touchstart', 460);
        const prevented = emit('touchmove', 454);
        emit('touchend', 454);
        return prevented;
      });

    expect(firstMovePrevented).toBe(true);
    await expect(
      page.locator('[data-book-page="cover"][data-book-current]')
    ).toBeVisible();
  });

  test('첫 장에서 표지를 닫고 연달아 밀어도 한 장씩 펼쳐진다', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 670 });
    await openCover(page);
    const initialScroll = await page.evaluate(() => window.scrollY);

    for (let repeat = 0; repeat < 2; repeat += 1) {
      await swipeCover(page, undefined, 410);
      await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(initialScroll);

      const book = await watchFirstCoverScroll(page);
      await dispatchSwipe(page, [350, 364, 420, 460]);
      await expect(book).toHaveAttribute(
        'data-cover-at-first-scroll',
        'visible'
      );
      await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBe(initialScroll);
      await expectCoverAndActions(page);
      await book.evaluate((node) => {
        delete node.dataset.coverAtFirstScroll;
      });
    }

    const book = await watchFirstCoverScroll(page);
    await swipeCover(page, undefined, 410);
    await expect(book).toHaveAttribute('data-cover-at-first-scroll', 'hidden');
  });

  test('넘김 도중 바뀐 높이는 첫 장이 펼쳐진 뒤 반영한다', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 670 });
    await openCover(page);
    await expectCoverAndActions(page);

    const book = page.locator('[data-book="on"]');
    const bookHeight = () =>
      book.evaluate((node) =>
        parseFloat(node.style.getPropertyValue('--book-h'))
      );
    const initialHeight = await bookHeight();
    await swipeCover(page, async () => {
      // Safari 주소창이 사라질 때처럼 폭은 두고 창 높이만 바꾼다.
      await page.evaluate(() => {
        Object.defineProperty(window, 'innerHeight', {
          configurable: true,
          value: window.innerHeight + 48,
        });
        // iOS Safari는 주소창 높이가 바뀔 때 window resize 사이에
        // visualViewport 이벤트만 보낼 수 있다.
        window.visualViewport?.dispatchEvent(new Event('resize'));
        return new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );
      });
      expect(await bookHeight()).toBe(initialHeight);
    });
    await expect.poll(bookHeight).toBe(initialHeight + 48);
    await expect(
      page.locator('[data-book-page="why"][data-book-current]')
    ).toBeVisible();
  });

  test('표지 넘김 중 스크롤 위치가 몰려 와도 중간 프레임을 그린다', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 670 });
    // 글꼴 준비에 따른 재측정과 스크롤이 같은 프레임에 예약되는 경우를 재현한다.
    await page.addInitScript(() => {
      const ready = new Promise<FontFaceSet>((resolve) => {
        window.addEventListener(
          'test-fonts-ready',
          () => resolve(document.fonts),
          { once: true }
        );
      });
      Object.defineProperty(document.fonts, 'ready', { value: ready });
    });
    await openCover(page);

    const turn = await page.evaluate(async () => {
      window.dispatchEvent(new Event('test-fonts-ready'));
      await Promise.resolve();
      const book = document.querySelector<HTMLElement>('[data-book="on"]')!;
      const lid = book.querySelector<HTMLElement>('[data-cover-lid]')!;
      const height = parseFloat(book.style.getPropertyValue('--book-h'));
      const chapter = Math.round(height * 0.8);

      // 주소창이 움직이며 스크롤이 한 프레임 만에 다음 스냅에 도착한 경우.
      window.scrollTo({ top: chapter, behavior: 'instant' });
      window.dispatchEvent(new Event('scroll'));
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve())
      );
      return { chapter, scroll: scrollY, rotation: lid.style.transform };
    });

    expect(turn.scroll).toBe(turn.chapter);
    expect(parseFloat(turn.rotation.slice('rotateY('.length))).toBeLessThan(0);
    await expect(
      page.locator('[data-book-page="why"][data-book-current]')
    ).toBeVisible();
  });

  test('모바일의 짧은 트랙패드 제스처도 첫 장을 한 번에 펼친다', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 670 });
    await openCover(page);
    await expectCoverAndActions(page);

    const book = await watchFirstCoverScroll(page);

    await page.mouse.move(32, 330);
    await page.mouse.wheel(0, 128);
    await expect(page.locator('[data-book-page="cover"]')).toBeHidden();
    await expect(
      page.locator('[data-book-page="why"][data-book-current]')
    ).toBeVisible();
    await expect(book).toHaveAttribute('data-cover-at-first-scroll', 'hidden');
    await expect(book.locator('[data-cover-leaf] [data-book-twin]')).toHaveCSS(
      'opacity',
      '1'
    );
  });

  test('가로 화면과 글자 확대에서도 표지 비율과 버튼 노출을 유지한다', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await openCover(page);
    await expectCoverAndActions(page);

    await page.addStyleTag({ content: 'html { font-size: 150%; }' });
    await expectCoverAndActions(page);
    await page.getByRole('button', { name: '목차', exact: true }).click();
    await expect(page.locator('#book-toc:popover-open')).toBeInViewport({
      ratio: 0.99,
    });
    await page.keyboard.press('Escape');

    await page.setViewportSize({ width: 390, height: 730 });
    await expectCoverAndActions(page);
  });
});
