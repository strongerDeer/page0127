import { useRef, useState } from 'react';

import { Button, SelectItem } from '@repo/ui';
import { expect, userEvent, within } from 'storybook/test';

import { RoomSelect } from './RoomSelect';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

const longTitle = '서재의 가장 깊은 곳에서 발견한 긴 제목을 가진 검수용 책';

function NativeDialogSelect() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState('short');

  return (
    <>
      <Button onClick={() => dialog.current?.showModal()}>책 고르기</Button>
      <dialog
        ref={dialog}
        aria-label='올해의 책 고르기'
        className='m-auto w-[240px] max-w-full rounded-lg bg-card p-4 text-text-strong'
      >
        <RoomSelect
          aria-label='올해의 책'
          value={value}
          onValueChange={setValue}
          className='w-full'
        >
          <SelectItem value='short'>짧은 제목</SelectItem>
          <SelectItem value='long'>{longTitle}</SelectItem>
        </RoomSelect>
        <Button onClick={() => dialog.current?.close()}>닫기</Button>
      </dialog>
    </>
  );
}

const meta = {
  title: 'Features/GrowingLibrary/방 선택기',
  component: NativeDialogSelect,
} satisfies Meta<typeof NativeDialogSelect>;
export default meta;
type Story = StoryObj<typeof meta>;

export const NativeDialog: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: '책 고르기' }));
    const drawer = within(
      canvas.getByRole('dialog', { name: '올해의 책 고르기' })
    );
    await userEvent.click(drawer.getByRole('combobox', { name: '올해의 책' }));
    await userEvent.click(
      await drawer.findByRole('option', { name: longTitle })
    );
    await expect(
      await drawer.findByRole('combobox', { name: '올해의 책' })
    ).toHaveTextContent(longTitle);
    await userEvent.click(await drawer.findByRole('button', { name: '닫기' }));
  },
};
