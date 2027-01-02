import { expect, userEvent, waitFor } from 'storybook/test';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { PublicBookShelf } from './PublicBookShelf';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

/** 네트워크 없이 그리는 가짜 표지 — 색 상자에 제목만 */
const fakeCover = (title: string, from: string, to: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="480"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="340" height="480" fill="url(#g)"/><text x="170" y="150" text-anchor="middle" font-size="34" font-weight="700" fill="#1b1d22" font-family="sans-serif">${title}</text></svg>`
  )}`;

const meta = {
  title: 'Widgets/Book/책장',
  component: PublicBookShelf,
  args: {
    username: 'me',
    compact: true,
    plateLabel: '2026',
    books: [
      createTestBook({
        title: '공개한 인생책',
        rating: 5,
        is_life_book: true,
        is_public: true,
        cover_image: fakeCover('공개한 책', '#e8d3b0', '#c47a4a'),
      }),
      createTestBook({
        title: '비공개로 둔 책',
        rating: 5,
        is_life_book: true,
        is_public: false,
        cover_image: fakeCover('비공개 책', '#cfe3f2', '#3f6fa6'),
      }),
      createTestBook({
        title: '나만의 책',
        rating: 5,
        is_life_book: true,
        is_public: false,
        catalog_review_status: 'pending',
        cover_image: null,
      }),
      createTestBook({
        title: '책등으로 꽂힌 비공개 책',
        rating: 3,
        is_public: false,
        spine_image: null,
        thickness_mm: 24,
      }),
      createTestBook({
        title: '공개 책등',
        cover_image: fakeCover('공개 책등', '#c6edfc', '#5da3e1'),
        rating: 3,
        is_public: true,
        spine_image: null,
        thickness_mm: 20,
      }),
    ],
  },
  decorators: [
    (Story) => (
      <div className='mx-auto max-w-3xl p-5'>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PublicBookShelf>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 주인 책장 — 비공개 책의 원본에 잠금 표시를 붙인다 */
export const OwnerWithPrivateBooks: Story = {
  args: { isOwner: true },
  play: async ({ canvasElement }) => {
    const spine = canvasElement.querySelector<HTMLElement>(
      '[data-preview-width]'
    )!;
    const width = spine.offsetWidth;
    await expect(spine.querySelector('img')).toBeNull();
    await userEvent.hover(spine);
    await waitFor(() =>
      expect(spine.querySelector('[data-ready] img')).not.toBeNull()
    );
    await expect(spine.offsetWidth).toBe(width);
    await userEvent.unhover(spine);
  },
};

/** 방문자가 보는 남의 책장 — 비공개 완독 책은 제목 없이 "비공개 도서" 북커버로만 꽂힌다 */
export const VisitorWithMaskedBooks: Story = {
  args: {
    username: 'someone',
    books: [
      createTestBook({
        id: 'pub-1',
        title: '공개 책등',
        cover_image: fakeCover('공개 책등', '#c6edfc', '#5da3e1'),
        rating: 3,
        is_public: true,
        spine_image: null,
        thickness_mm: 20,
      }),
      createTestBook({
        id: 'private-0',
        title: '비공개 도서',
        is_public: false,
        is_masked: true,
        spine_image: null,
        cover_image: null,
      }),
    ],
  },
};

const fakeSpine = (width: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="400"><rect width="${width}" height="400" fill="#325776"/></svg>`
  )}`;

export const ThickAndThinSpines: Story = {
  args: {
    deferOffscreenImages: true,
    books: [
      createTestBook({
        title: '두꺼운 책등',
        rating: 3,
        shelf_height_mm: 210,
        spine_image: fakeSpine(68),
      }),
      createTestBook({
        title: '얇은 책등',
        rating: 3,
        shelf_height_mm: 210,
        spine_image: fakeSpine(28),
      }),
      createTestBook({
        title: '표지',
        rating: 5,
        shelf_height_mm: 210,
        cover_image: fakeCover('표지', '#e8d3b0', '#c47a4a'),
      }),
    ],
  },
  play: async ({ canvas }) => {
    const thick = await canvas.findByRole('img', { name: '두꺼운 책등' });
    const thin = await canvas.findByRole('img', { name: '얇은 책등' });
    const cover = await canvas.findByRole('img', { name: '표지' });
    for (const spine of [thick, thin]) {
      await waitFor(() =>
        expect((spine as HTMLImageElement).naturalWidth).toBeGreaterThan(0)
      );
      await expect(getComputedStyle(spine).objectFit).toBe('contain');
      await expect(getComputedStyle(spine).objectPosition).toBe('50% 100%');
      await expect(
        spine.parentElement!.querySelector(
          '[data-spine-edges], [data-spine-extension]'
        )
      ).toBeNull();
    }
    await expect(getComputedStyle(cover).objectFit).toBe('contain');

    for (const spine of [thick, thin]) {
      const { width, height } = spine.getBoundingClientRect();
      await expect(width).toBe(26);
      await expect(height).toBe(203);
    }
  },
};

const MANY_COLORS = ['#e8d3b0', '#cfe3f2', '#f2d0d0', '#d6ecd2', '#e4dcf3'];

/** 책이 많은 서재 — 앞의 몇 단(PC 3단·폰 4단)만 그리고 "더 보기"로 최대 100권씩 펼친다 */
export const ManyBooksPaginated: Story = {
  args: {
    username: 'someone',
    plateLabel: undefined,
    paginate: true,
    books: Array.from({ length: 250 }, (_, i) =>
      createTestBook({
        id: `many-${i}`,
        title: `책 ${i + 1}`,
        rating: i % 9 === 0 ? 5 : 3,
        is_public: true,
        spine_image: null,
        thickness_mm: 14 + (i % 5) * 6,
        cover_image: fakeCover(
          `책 ${i + 1}`,
          MANY_COLORS[i % 5],
          MANY_COLORS[(i + 2) % 5]
        ),
      })
    ),
  },
  decorators: [
    (Story) => (
      <div className='mx-auto max-w-6xl p-5'>
        <Story />
      </div>
    ),
  ],
};

export const PrivateSpinePhotos: Story = {
  args: {
    isOwner: true,
    physicalSpines: true,
    naturalSpines: true,
    deferOffscreenImages: true,
    books: [42, 29, 37, 34].map((width, i) =>
      createTestBook({
        id: 'private-' + i,
        title: '비공개 책등 ' + i,
        rating: 3,
        is_public: false,
        is_life_book: false,
        spine_image: fakeSpine(width),
      })
    ),
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const spines = canvasElement.querySelectorAll<HTMLImageElement>('li[data-clarity-mask] a > img');
      expect(spines.length).toBe(4);
      for (const spine of spines) {
        const link = spine.parentElement!;
        const {width, height} = link.getBoundingClientRect();
        expect(width).toBeCloseTo(height * spine.naturalWidth / spine.naturalHeight, 1);
        expect(getComputedStyle(link).boxShadow).toBe('none');
        expect(link.querySelector('[data-private-lock="owner"]')).not.toBeNull();
      }
    });
  },
};
