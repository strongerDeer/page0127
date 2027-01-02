import { expect, userEvent, waitFor, within } from 'storybook/test';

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
          {
            id: 'q2',
            isbn,
            created_at: '2026-01-04T01:10:00Z',
            page: 12,
            text: '겨울의 화분에도 물이 필요하다.',
            underline_days: ['2026-01-04'],
          },
          {
            id: 'q3',
            isbn,
            created_at: '2026-02-11T03:10:00Z',
            page: null,
            text: '창가에 새 잎이 돋았다.',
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
    await expect(
      c.getByRole('button', { name: /오늘의 햇살/ })
    ).toHaveTextContent('작은 정원 · 24쪽');
    const group = c.getByRole('button', { name: /문장 3개/ });
    await expect(group).toHaveAttribute('aria-expanded', 'false');
    await expect(c.queryByText('올해의 첫 기록')).not.toBeInTheDocument();
    await userEvent.click(group);
    await expect(c.getByText('올해의 첫 기록')).toBeVisible();
    await expect(c.queryByText('밑줄 긋기')).not.toBeInTheDocument();
    const sort = c.getByRole('combobox', { name: '문장 정렬' });
    const choose = async (name: string) => {
      await userEvent.click(sort);
      await userEvent.click(
        await within(document.body).findByRole('option', { name })
      );
      await waitFor(() =>
        expect(within(document.body).queryByRole('listbox')).toBeNull()
      );
      await expect(sort).toHaveTextContent(name);
    };
    const firstLine = () => c.getAllByRole('button', { name: /저장/ })[0];
    await expect(firstLine()).toHaveTextContent('24쪽');
    await choose('최근 등록순');
    await expect(firstLine()).toHaveTextContent('새 잎');
    await choose('쪽수순');
    await expect(firstLine()).toHaveTextContent('12쪽');
    await choose('등록순');
    await userEvent.click(firstLine());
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

export const FromCalendar: StoryObj<typeof meta> = {
  args: { initialDaily: true, initialDate: '2026-12-25' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('전체 날짜 보기')).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: /내 문장/ }));
    await expect(c.queryByText('전체 날짜 보기')).toBeNull();
    await expect(c.getByRole('button', { name: /문장 3개/ })).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: /오늘의 문장/ }));
    await expect(c.getByRole('button', { name: /창밖의/ })).toBeVisible();
  },
};

export const AddNote: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: '문장 남기기' }));
    const book = c.getByRole('combobox', { name: '문장을 남길 책' });
    const form = book.closest('form')!;
    await expect(form.checkValidity()).toBe(false);
    await userEvent.click(book);
    await userEvent.click(
      await within(document.body).findByRole('option', { name: '작은 정원' })
    );
    await waitFor(() =>
      expect(within(document.body).queryByRole('listbox')).toBeNull()
    );
    await waitFor(() => expect(new FormData(form).get('isbn')).toBe(isbn));
  },
};
