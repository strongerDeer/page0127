import { useState } from 'react';

import { expect, userEvent, waitFor, within } from 'storybook/test';

import { waitForDialog } from '../../../../.storybook/waitForDialog';
import { RecommendationGroups } from './RecommendationGroups';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

const book = {
  id: 'a',
  title: '기억의 정원',
  author: '김여름',
  isbn: null,
  cover_image: null,
  provider_item_id: null,
  reason: '일상의 작은 풍경을 기록한 책이에요.',
};
const Preview = () => {
  const [hidden, hide] = useState(false);
  return (
    <section>
      <h2>다음에 읽을 책</h2>
      <RecommendationGroups
        match={hidden ? [] : [book]}
        expand={[{ ...book, id: 'b', title: '온실의 풍경' }]}
        challenge={[]}
        exclusions={hidden ? [{ ...book, id: 'excluded' }] : []}
        onExclude={async (id, exclude) => {
          if (id !== (exclude ? 'a' : 'excluded')) return { ok: false };
          hide(exclude);
          return { ok: true };
        }}
      />
    </section>
  );
};
export default { title: '서재/추천 관리', component: Preview } satisfies Meta<
  typeof Preview
>;
export const ExcludeAndRestore: StoryObj<typeof Preview> = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const closeFinished = () =>
      waitFor(() => {
        expect(
          canvasElement.ownerDocument.querySelector('[role="dialog"]')
        ).toBeNull();
        expect(canvasElement.ownerDocument.body.style.pointerEvents).not.toBe(
          'none'
        );
      });
    await userEvent.click(canvas.getByText('성향 확장'));
    await expect(canvas.getByText('온실의 풍경')).toBeVisible();
    await userEvent.click(canvas.getByText('성향 맞춤'));
    await userEvent.click(canvas.getByText('읽었어요'));
    await waitForDialog(canvasElement);
    await userEvent.click(await body.findByRole('button', { name: '취소' }));
    await closeFinished();
    await userEvent.click(canvas.getByText('읽었어요'));
    await waitForDialog(canvasElement);
    await userEvent.click(
      await body.findByRole('button', { name: '다시 추천하지 않기' })
    );
    await closeFinished();
    await userEvent.click(await canvas.findByText('추천에서 제외한 책 1권'));
    await userEvent.click(canvas.getByText('되돌리기'));
    await expect(await canvas.findByText('기억의 정원')).toBeVisible();
    await expect(canvas.queryByText('되돌리기')).not.toBeInTheDocument();
  },
};
