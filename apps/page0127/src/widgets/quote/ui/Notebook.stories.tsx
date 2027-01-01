import { expect, userEvent, within } from 'storybook/test';

import { Notebook } from './Notebook';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';
const isbn = '1234567890123';
const created_at = '2025-12-31T15:30:00Z';
const book = {
  isbn,
  id: 'b1',
  title: '작은 정원',
  author: '봄',
  cover_image: null,
  created_at,
};
const readOnly = () => Promise.resolve({ ok: true as const });
const meta = {
  title: 'Library/Notebook',
  component: Notebook,
  parameters: { nextjs: { appDirectory: true } },
  args: {
    username: 'reader',
    owner: 'reader',
    today: '2027-01-01',
    initialDaily: false,
    books: [book],
    annotations: [],
    groups: [
      {
        isbn,
        book,
        lastQuotedAt: created_at,
        quotes: [
          {
            id: 'q1',
            isbn,
            created_at,
            page: 24,
            text: '꽃이 피기 전에도 정원은 자란다.',
            note_memo: '올해의 첫 기록',
          },
        ],
      },
    ],
    draws: [
      {
        sentence_id: 's1',
        draw_date: '2026-12-25',
        book_title: '저녁의 메모',
        text: '창밖의 첫눈을 오래 바라보았다.',
        page: null,
        isbn: null,
        author: null,
        translator: null,
        cover_image: null,
      },
    ],
    saveNoteAction: readOnly,
    addQuoteAction: readOnly,
    updateQuoteAction: readOnly,
  },
} satisfies Meta<typeof Notebook>;
export default meta;
export const MyNotes: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: /문장 1개/ }));
    await expect(c.getByText('올해의 첫 기록')).toBeVisible();
    await expect(c.queryByText('밑줄 긋기')).not.toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: /24쪽/ }));
    await expect(c.getByText('밑줄 긋기')).toBeVisible();
  },
};
export const Daily: StoryObj<typeof meta> = {
  args: { initialDaily: true },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: /창밖의/ }));
    await expect(c.getByText('내 문장에 담기')).toBeVisible();
    await expect(c.getByText('밑줄 긋기')).toBeVisible();
  },
};
