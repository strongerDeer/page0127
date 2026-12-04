import { expect, userEvent, within } from 'storybook/test';

import { QuotePasteForm } from './QuotePasteForm';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

/** HJ 가 노션에 적어 둔 모양 — 쪽수 줄 + 여러 문단 + 서식 기호 */
const NOTION = `265

기이한 일이었지만, 그런 나영규 때문에 나는 갑자기 **편안해졌다.**

270

나는 울었다. 추억 속의 아버지를 사랑하는 마음이 절정에 다다랐을 때 …

295-296

인간에게는 행복만큼 불행도 필수적인 것이다. 이모의 가르침대로 하자면 나는 김장우 손을 잡아야 <u>**옳은 것이었다.**</u>

…

삶의 어떤 교훈도 내 속에서 체험된 후가 아니면 절대 마음으로 들을 수 없다.

---

쪽수를 안 적은 문단 예시`;

const meta = {
  title: 'features/book-quote/QuotePasteForm',
  component: QuotePasteForm,
  args: { isbn: '9788998441012', onDone: () => {} },
  // useRouter(app router) 를 쓰는 컴포넌트
  parameters: { nextjs: { appDirectory: true } },
  decorators: [
    (Story) => (
      <div className='max-w-xl p-4'>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof QuotePasteForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 1. 붙여넣기 칸 */
export const Empty: Story = {};

/** 2. 나눠 보기 — 쪽수 줄마다 한 문장, 범위는 앞 쪽, --- 뒤는 쪽수 없음 */
export const Preview: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByLabelText('붙여넣을 문장'));
    await userEvent.paste(NOTION);
    await userEvent.click(
      canvas.getByRole('button', { name: '4개로 나눠 보기' })
    );
    await expect(canvas.getByText('문장 4개')).toBeInTheDocument();
    await expect(canvas.getByText('p. 295')).toBeInTheDocument();
    await expect(
      canvas.getByText('쪽수 없음 · 눌러서 적기')
    ).toBeInTheDocument();
  },
};
