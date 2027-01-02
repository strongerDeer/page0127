import { useState } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, userEvent, within } from 'storybook/test';

import { RoomPreviewCard } from '@/features/growing-library/ui/RoomPreviewCard';

import { PublicLibraryHeader } from './PublicLibraryHeader';

import type { LibraryTaste } from './model/libraryTaste';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';

/**
 * 공개 서재 상단 띠 — 명함(왼쪽) + 배너(오른쪽).
 * 보는 사람에 따라 배너가 바뀐다: 주인=AI 취향 분석 / 비로그인 방문자="나는?".
 * 팔로우 숫자는 followSnapshot 으로 넘겨 요청 없이 그린다.
 */
const Provider = ({ children }: { children: React.ReactNode }) => {
  const [cache] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
  );
  return <QueryClientProvider client={cache}>{children}</QueryClientProvider>;
};

const taste = {
  id: 'a1',
  createdAt: '2026-11-29T00:00:00Z',
  headline: '책을 내일 바꿀 한 가지로 읽는 사람',
  topics: ['일상과 습관', '돈과 태도', '창업과 협업'],
  books: [
    {
      id: 'b1',
      title: '아주 작은 습관의 힘',
      author: '제임스 클리어',
      cover_image: null,
      provider_item_id: null,
      topic: '일상과 습관',
    },
    {
      id: 'b2',
      title: '돈의 심리학',
      author: '모건 하우절',
      cover_image: null,
      provider_item_id: null,
      topic: '돈과 태도',
    },
    {
      id: 'b3',
      title: '유난한 도전',
      author: '정경화',
      cover_image: null,
      provider_item_id: null,
      topic: '창업과 협업',
    },
  ],
} satisfies LibraryTaste;

const meta = {
  title: 'Widgets/PublicLibrary/서재 상단 띠',
  component: PublicLibraryHeader,
  parameters: { nextjs: { appDirectory: true }, layout: 'fullscreen' },
  decorators: [
    (Story, { args }) => (
      <Provider>
        <div className='mx-auto max-w-[1080px]'>
          <RoomPreviewCard
            href='/stronger_khj/room'
            isOwner={args.isOwnProfile}
            ownerName={args.username}
            bookCount={42}
          />
          <Story />
        </div>
      </Provider>
    ),
  ],
  args: {
    profile: {
      id: 'u1',
      nickname: 'stronger_khj',
      bio: '삶의 해상도를 높이기 위해 책을 읽습니다',
      photo_url: null,
    },
    username: 'stronger_khj',
    isOwnProfile: true,
    compatibilityBookCount: 0,
    currentUserId: 'u1',
    showVisitorTasteTest: true,
    analyzableBookCount: 12,
    newBooksSinceLastAnalysis: 1,
    taste,
    tasteAnalysisRemaining: 3,
    ratingNudge: null,
    readerCard: {
      identity: {
        source: 'analysis',
        name: '일의 기술을 모으는 사람',
        color: '#2d78db',
      },
      stat: '올해 19권 완독',
      totalBooks: 42,
    },
    followSnapshot: {
      stats: { followers_count: 5, following_count: 4 },
      isFollowing: false,
    },
    onSetGoal: () => {},
    onOpenBingo: () => {},
  },
} satisfies Meta<typeof PublicLibraryHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

// 프로필의 투명한 여백이 방 링크를 덮어도 일반적인 DOM 클릭 검사는 통과한다.
const checkRoomLink = async (canvasElement: HTMLElement) => {
  const label = within(canvasElement).getByText('방 크게 보기');
  label.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  const { left, top, width, height } = label.getBoundingClientRect();
  const hit = canvasElement.ownerDocument.elementFromPoint(
    left + width / 2,
    top + height / 2
  );
  await expect(hit?.closest('a')).toHaveAttribute('href', '/stronger_khj/room');
};

export const Owner: Story = {
  name: '주인(나)',
  play: async ({ canvasElement }) => {
    await checkRoomLink(canvasElement);
    const canvas = within(canvasElement);
    const header = canvas.getByRole('banner');
    const avatar = canvas.getByText('S');
    const overlap =
      header.getBoundingClientRect().top - avatar.getBoundingClientRect().top;
    await expect(overlap).toBeCloseTo(
      window.matchMedia('(min-width: 48rem)').matches ? 62 : 30,
      0
    );
    await expect(canvas.queryByText('서재 이미지 저장')).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: '서재 설정' }));
    const dialog = within(document.body).getByRole('dialog');
    await expect(
      within(dialog).getByRole('link', { name: '책장 관리' })
    ).toHaveAttribute('href', '/library/manage');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(
      await canvas.findByRole('button', { name: /취향이 드러나는 책/ })
    );
    await expect(
      canvas.getByRole('link', { name: '취향 분석 전체 보기' })
    ).toHaveAttribute('href', '/stronger_khj?section=taste#library-tabs');
    await expect(
      canvas.getByRole('link', { name: /돈의 심리학/ })
    ).toHaveAttribute('href', '/stronger_khj/b2');
  },
};

/** 로그인 안 한 방문자 — 오른쪽은 "나는?" 배너, 이름 아래 공개 근거 책 세 권 */
export const Guest: Story = {
  name: '비로그인 방문자',
  play: async ({ canvasElement }) => {
    await checkRoomLink(canvasElement);
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: /취향이 드러나는 책/ });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    await expect(
      canvas.getByRole('link', { name: /돈의 심리학/ })
    ).toHaveAttribute('href', '/stronger_khj/b2/info');
    await expect(
      canvas.queryByRole('link', { name: '취향 분석 전체 보기' })
    ).toBeNull();
    await userEvent.click(toggle);
    await expect(canvas.queryByText('돈의 심리학')).toBeNull();
  },
  args: {
    isOwnProfile: false,
    currentUserId: undefined,
    analyzableBookCount: 0,
    tasteAnalysisRemaining: 0,
  },
};

/** 로그인한 방문자 — 케미 배너(주) + 성향 테스트(보조) */
export const MemberVisitor: Story = {
  name: '로그인 방문자',
  args: {
    isOwnProfile: false,
    currentUserId: 'u2',
    compatibilityBookCount: 8,
    taste,
    analyzableBookCount: 0,
    tasteAnalysisRemaining: 0,
  },
  play: async ({ canvasElement }) => {
    const banner = within(
      within(canvasElement).getByRole('region', { name: '독서 궁합' })
    );
    const question = banner.getByRole('heading', {
      name: '나와 이 서재, 얼마나 닮았을까?',
    });
    await expect(question).toBeVisible();
    await expect(question.querySelector('br')).toBeNull();
    await expect(
      banner.getByRole('link', { name: '둘의 궁합 보기' })
    ).toHaveAttribute('href', '/stronger_khj/compatibility');
  },
};

export const NoPublicEvidence: Story = {
  name: '공개 근거 책이 없는 방문자 화면',
  args: {
    isOwnProfile: false,
    currentUserId: undefined,
    taste: { ...taste, books: [] },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(taste.headline)).toBeVisible();
    await expect(
      canvas.queryByRole('button', { name: /취향이 드러나는 책/ })
    ).toBeNull();
  },
};
