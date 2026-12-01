import { expect, userEvent, within } from 'storybook/test';

import { StoryMarkdown } from './StoryMarkdown';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

const BODY = [
  '## 독후감 — 로맨스보다 도파민',
  '',
  '결말 앞까지는 누구나 읽을 수 있어요.',
  '',
  '[[결말]]',
  '',
  '결혼과 이혼을 이미 경험한 서른아홉의 주인공 폴에게 사랑은 더 이상 아름답기만 한 감정이라 할 수 없다.',
  '',
  '소설은 로제가 또다시 예전과 똑같은 행동을 반복할 것을 암시하며 끝난다.',
  '',
  '[[/결말]]',
  '',
  '## 마치며',
  '',
  '여러분은 폴의 선택을 어떻게 보셨나요?',
].join('\n');

const meta = {
  title: 'Entities/Story/본문 결말 접기',
  component: StoryMarkdown,
  args: { body: BODY },
  decorators: [
    (Story) => (
      <div className='mx-auto max-w-2xl p-5'>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StoryMarkdown>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 처음엔 접혀 있고, 머리를 누르면 펼쳐진다 */
export const Folded: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    const details = canvasElement.querySelector('details');
    await expect(details).not.toBeNull();
    await expect(details?.open).toBe(false);
    await userEvent.click(page.getByText('⚠️ 여기부터 결말 이야기예요'));
    await expect(details?.open).toBe(true);
  },
};
