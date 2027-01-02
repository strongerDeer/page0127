import { expect, userEvent, within } from 'storybook/test';

import { HomeCover } from './HomeCover';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import styles from './HomeCover.module.css';

const meta = {
  title: 'Widgets/Home/표지',
  component: HomeCover,
  parameters: { layout: 'fullscreen', nextjs: { appDirectory: true } },
  args: {
    member: { username: 'reader', displayName: '독자' },
    belts: [],
    cover: null,
    start: 0,
    readSentenceAction: async () => ({
      memberId: 'reader',
      todayBookHref: null,
      libraryHref: '/reader?section=stats#reading-calendar',
      today: {
        sentence_id: 's1',
        draw_date: '2027-01-02',
        book_title: '저녁의 메모',
        text: '창밖의 첫눈을 오래 바라보았다.',
        author: null,
        translator: null,
        page: null,
        isbn: null,
        cover_image: null,
      },
    }),
  },
} satisfies Meta<typeof HomeCover>;

export default meta;

export const InlineSentence: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const url = location.href;
    const book = canvasElement.querySelector<HTMLElement>('[data-cover-book]')!;
    const center = (element: HTMLElement) => {
      const { left, width } = element.getBoundingClientRect();
      return left + width / 2;
    };
    const hero = canvasElement.querySelector<HTMLElement>('#book-cover')!;
    const checkSpread = async (leftPage: string) => {
      await expect(center(book)).toBeCloseTo(center(hero), 0);
      if (!window.matchMedia('(min-width: 640px)').matches) return;
      const left = book
        .querySelector<HTMLElement>(`.${leftPage}`)!
        .getBoundingClientRect();
      await expect(left.width).toBeCloseTo(
        book.getBoundingClientRect().width,
        0
      );
      await expect(left.left).toBeGreaterThanOrEqual(
        hero.getBoundingClientRect().left
      );
    };
    const carrot = c.getByRole('link', { name: /오늘의 문장/ });
    await userEvent.click(carrot);
    const region = within(
      await c.findByRole('region', { name: '오늘의 문장' })
    );
    await expect(
      await region.findByText(/창밖의 첫눈/, {}, { timeout: 5000 })
    ).toBeVisible();
    await expect(within(document.body).queryByRole('dialog')).toBeNull();
    await expect(location.href).toBe(url);
    await expect(region.queryByText('이번 주 내 기록')).toBeNull();
    await expect(region.getByText('오늘의 독서운')).toBeVisible();
    await expect(
      await c.findByRole('button', { name: '문장 복사' }, { timeout: 2500 })
    ).toBeVisible();
    await expect(c.getByText('내 서재 가기').closest('[inert]')).not.toBeNull();
    await expect(
      c.getByRole('button', { name: '문장 카드 공유' })
    ).toBeVisible();
    await expect(
      c.getByRole('link', { name: '내 서재 캘린더 보기' })
    ).toHaveAttribute('href', '/reader?section=stats#reading-calendar');
    await checkSpread(styles.verso);
    await expect(book).toHaveAttribute('data-open', 'true');
    await expect(book).toContainElement(region.getByText('오늘의 문장'));
    await userEvent.click(
      region.getByRole('button', { name: '표지로 돌아가기' })
    );
    await expect(carrot).toBeVisible();
    await expect(
      await c.findByRole('link', { name: /내 서재 가기/ })
    ).toBeVisible();
    await expect(
      c.queryByRole('button', { name: '문장 카드 공유' })
    ).toBeNull();
    await expect(book).toHaveAttribute('data-open', 'false');
    await userEvent.click(c.getByRole('button', { name: '책 펼치기' }));
    await checkSpread(styles.paper);
    await userEvent.click(carrot);
    await expect(await c.findByText(/창밖의 첫눈/)).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: '서재로 돌아가기' }));
    await expect(book).toHaveAttribute('data-open', 'true');
    await expect(c.queryByRole('region', { name: '오늘의 문장' })).toBeNull();
  },
};
