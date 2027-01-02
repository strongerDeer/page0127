import { expect, userEvent, within } from 'storybook/test';

import { HomeCover } from './HomeCover';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

const meta = {
  title: 'Widgets/Home/표지',
  component: HomeCover,
  parameters: { nextjs: { appDirectory: true } },
  args: {
    member: { username: 'reader', displayName: '독자' },
    belts: [],
    cover: null,
    start: 0,
    readSentenceAction: async () => ({
      memberId: 'reader',
      todayBookHref: null,
      drawDates: [],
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
    await userEvent.click(
      region.getByRole('button', { name: '표지로 돌아가기' })
    );
    await expect(carrot).toBeVisible();
  },
};
