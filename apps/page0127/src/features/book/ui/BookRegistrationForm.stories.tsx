import { expect, fn, userEvent, within } from 'storybook/test';

import { BookRegistrationForm } from './BookRegistrationForm';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

const meta = {
  title: 'Features/Book/읽는 중 등록',
  component: BookRegistrationForm,
  args: {
    book: {
      isbn: '9780000000001',
      title: '다음 한 권',
      subTitle: null,
      author: '어떤 작가',
      publisher: '출판사',
      pubDate: null,
      description: '',
      category: '소설',
      coverImage: '',
      spineImage: null,
      backImage: null,
      page: 320,
      toc: null,
      dimensions: null,
      source: 'manual',
      providerItemId: null,
      providerLink: '',
    },
    onSubmit: fn(),
    onCancel: fn(),
    initialStatus: 'reading',
  },
} satisfies Meta<typeof BookRegistrationForm>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Reading: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('combobox')).toHaveTextContent('읽는 중');
    await userEvent.click(canvas.getByRole('button', { name: '등록하기' }));
    await expect(args.onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'reading' })
    );
    await expect(args.onSubmit).not.toHaveBeenCalledWith(
      expect.objectContaining({ completed_date: expect.any(String) })
    );
  },
};
export const EditingWins: Story = {
  name: '완독 기록 수정은 기존 상태와 기록 항목 순서 유지',
  args: {
    initialData: { status: 'completed' },
    quotesSection: (
      <div>
        <p>내가 모은 문장</p>
        <button type='button'>문장 추가</button>
      </div>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('combobox', { name: /독서 상태/ })
    ).toHaveTextContent('완독');

    const fields = [
      canvas.getByText('평가 점수'),
      canvas.getByLabelText('이 책을 한 문장으로 남긴다면?'),
      canvas.getByText('내가 모은 문장'),
      canvas.getByLabelText('나만의 메모'),
      canvas.getByLabelText('태그'),
    ];
    for (const [index, field] of fields.slice(1).entries()) {
      await expect(
        fields[index].compareDocumentPosition(field) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }

    const tabStops = [
      ...[1, 2, 3, 4, 5].map((score) =>
        canvas.getByRole('button', { name: new RegExp(`^${score}점$`) })
      ),
      canvas.getByRole('button', { name: '평가 안 함' }),
      canvas.getByRole('button', { name: '인생책' }),
      canvas.getByLabelText('이 책을 한 문장으로 남긴다면?'),
      canvas.getByRole('button', { name: '문장 추가' }),
      canvas.getByLabelText('나만의 메모'),
      canvas.getByLabelText('태그'),
      canvas.getByRole('switch', { name: '공개 설정' }),
      canvas.getByRole('button', { name: '취소' }),
      canvas.getByRole('button', { name: '수정하기' }),
    ];
    tabStops[0].focus();
    for (const stop of tabStops.slice(1)) {
      await userEvent.tab();
      await expect(stop).toHaveFocus();
    }
  },
};
export const FinishReading: Story = {
  name: '읽는 중에서 완독으로 수정해도 시작일 유지',
  args: {
    initialData: { status: 'reading', start_date: '2026-12-08' },
    onSubmit: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const status = canvas.getByRole('combobox', { name: /독서 상태/ });
    await expect(status).toHaveTextContent('읽는 중');
    await userEvent.click(status);
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByRole('option', { name: '완독' }));

    await expect(
      await canvas.findByRole('switch', { name: '시작일' })
    ).toBeChecked();
    await expect(canvas.getByLabelText('시작 날짜')).toHaveValue('2026-12-08');
    await userEvent.click(canvas.getByRole('button', { name: '수정하기' }));
    await expect(args.onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'completed', start_date: '2026-12-08' })
    );
  },
};
export const Completed: Story = {
  name: '완독 등록 — 필수/선택 구분',
  args: { initialStatus: 'completed' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('combobox', { name: /독서 상태/ })
    ).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('switch', { name: '시작일' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByLabelText('완독일 기록 방식')).toHaveFocus();
    await expect(canvas.getByText('필수')).toBeInTheDocument();
    // 접힘 없이 선택 항목이 바로 보인다
    await expect(canvas.getByLabelText('나만의 메모')).toBeVisible();
    // 완독일은 [날짜 ▾] 선택과 날짜 입력칸이 한 줄
    await expect(canvas.getByLabelText('완독일 기록 방식')).toHaveTextContent(
      '날짜'
    );
    await expect(canvas.getByLabelText('완독 날짜')).toBeVisible();
    // 별을 고르면 점수마다 한마디가 바뀐다, 인생책은 별이 하트 색으로
    await userEvent.click(canvas.getByRole('button', { name: '4점' }));
    await expect(canvas.getByText('4점 · 좋았어요')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: '인생책' }));
    await expect(
      canvas.getByText('인생책 · 오래 곁에 둘 책이에요')
    ).toBeVisible();
  },
};

export const NarrowLongTitle: Story = {
  name: '모바일 등록에서 공백 없는 책 제목 줄바꿈',
  args: {
    book: {
      ...meta.args.book,
      title: 'Supercalifragilisticexpialidocious'.repeat(4),
      subTitle: 'LongSubtitle'.repeat(12),
      publisher: 'Publisher'.repeat(12),
    },
    onReselectBook: fn(),
  },
  decorators: [
    (Story) => (
      <div className='w-[272px]'>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByRole('heading', { name: args.book.title });
    const wrapper = canvasElement.firstElementChild!;
    await expect(wrapper.scrollWidth).toBeLessThanOrEqual(wrapper.clientWidth);
    await expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
    await userEvent.click(canvas.getByRole('button', { name: '책 변경' }));
    await expect(args.onReselectBook).toHaveBeenCalledOnce();
  },
};
