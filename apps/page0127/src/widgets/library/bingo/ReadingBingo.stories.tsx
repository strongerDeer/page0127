import { useState } from 'react';

import { expect, spyOn, userEvent, within } from 'storybook/test';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { startMission } from './autoFill';
import { restore } from './board';
import { bingoSlot } from './edition';
import { ReadingBingo } from './ReadingBingo';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

const meta = {
  title: 'Widgets/Library/독서 빙고',
  component: ReadingBingo,
  parameters: { nextjs: { appDirectory: true } },
  args: { owner: 'reader', books: [], library: [] },
  beforeEach() {
    const original = window.fetch;
    window.fetch = (input, init) =>
      input === '/api/reading-bingo'
        ? Promise.resolve(
            Response.json({ demo: true, edition: bingoSlot, history: [] })
          )
        : original(input, init);
    return () => {
      window.fetch = original;
    };
  },
} satisfies Meta<typeof ReadingBingo>;

export default meta;

export const OneBoard: StoryObj<typeof meta> = {
  name: '모드가 달라도 한 판만 진행',
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body);
    const button = (name: string) => screen.getByRole('button', { name });
    await userEvent.click(button('독서 빙고'));
    await userEvent.click(
      await screen.findByRole('button', { name: '빙고 시작하기' })
    );
    await userEvent.click(button('도전 모드'));
    await expect(
      screen.queryByRole('button', { name: '빙고 시작하기' })
    ).toBeNull();
    await userEvent.click(button('진행 중인 빙고 보기'));
    await expect(button('자유 모드')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(button('새로 시작하기'));
    await userEvent.click(button('끝내고 새로 시작'));
    await userEvent.click(button('도전 모드'));
    await userEvent.click(button('빙고 시작하기'));
    await userEvent.click(button('자유 모드'));
    await userEvent.click(button('진행 중인 빙고 보기'));
    await expect(button('도전 모드')).toHaveAttribute('aria-pressed', 'true');
  },
};

const RefreshPreview = () => {
  const [, refresh] = useState(0);
  const [finished, finish] = useState(false);
  return (
    <>
      <button type='button' onClick={() => refresh((n) => n + 1)}>
        책 목록 새로고침
      </button>
      <button onClick={() => finish(true)}>한 권 완독</button>
      <ReadingBingo
        summary
        owner='reader'
        books={[]}
        library={
          finished
            ? [
                createTestBook({
                  user_id: 'reader',
                  status: 'completed',
                  completed_date: '2027-01-02',
                }),
              ]
            : []
        }
      />
    </>
  );
};

export const StableSummary: StoryObj<typeof meta> = {
  name: '목표 옆 작은 판은 재조회 없이 새 완독만 반영',
  beforeEach() {
    const game = startMission(
      restore(null, []),
      [],
      'reader',
      new Date('2027-01-01')
    );
    const request = spyOn(window, 'fetch').mockImplementation(async () =>
      Response.json({ game, revision: 1, edition: bingoSlot, history: [] })
    );
    return () => request.mockRestore();
  },
  render: () => <RefreshPreview />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const button = await c.findByRole('button', {
      name: /독서 빙고.*0\/9권 완독/,
    });
    for (let i = 0; i < 3; i++)
      await userEvent.click(c.getByText('책 목록 새로고침'));
    await userEvent.click(c.getByText('한 권 완독'));
    await expect(button).toHaveTextContent('1/9권 완독');
    await expect(button).toHaveAttribute('aria-busy', 'false');
    await expect(window.fetch).toHaveBeenCalledTimes(1);
  },
};

export const RefreshWhilePlaying: StoryObj<typeof meta> = {
  name: '완독 정보가 바뀌어도 열어 둔 빙고판을 유지',
  render: () => <RefreshPreview />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const refresh = c.getByText('책 목록 새로고침');
    const body = within(document.body);
    await userEvent.click(
      await c.findByRole('button', { name: /독서 빙고.*만들기/ })
    );
    const start = await body.findByRole('button', { name: '빙고 시작하기' });
    await userEvent.click(start);
    const board = body.getByRole('button', { name: '새로 시작하기' });
    refresh.click();
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    await expect(board).toBeInTheDocument();
    await expect(body.queryByText('내 빙고판을 불러오고 있어요.')).toBeNull();
    await userEvent.keyboard('{Escape}');
  },
};
