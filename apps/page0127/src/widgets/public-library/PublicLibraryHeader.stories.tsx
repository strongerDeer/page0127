import { useState } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { PublicLibraryHeader } from './PublicLibraryHeader';

import type { PublicTasteHistoryItem } from '@/entities/taste-analysis/types';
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

const history = [
  {
    id: 'a1',
    personality_type: '일의 기술을 모으는 사람',
    created_at: '2026-11-29T00:00:00Z',
    analyzed_books_count: 12,
    liked_topics: [
      'UX·프로덕트 디자인',
      '프런트엔드·개발 실무',
      '개발자 커리어와 협업',
      '돈과 태도',
    ],
    headline: '책을 내일 바꿀 한 가지로 읽는 사람',
    // 표지는 비워 둔다 — BookCover 가 제목을 조판한다
    evidence: [
      {
        book_id: 'b1',
        title: '아주 작은 습관의 힘',
        cover_image: null,
        reason: '바로 써먹는 작은 변화를 찾는 시선',
        topics: [],
      },
      {
        book_id: 'b2',
        title: '돈의 심리학',
        cover_image: null,
        reason: '돈을 태도의 문제로 읽는 눈',
        topics: [],
      },
      {
        book_id: 'b3',
        title: '유난한 도전',
        cover_image: null,
        reason: '팀이 일하는 방식을 현장에서 배우려는 마음',
        topics: [],
      },
    ],
  },
] as unknown as PublicTasteHistoryItem[];

const meta = {
  title: 'Widgets/PublicLibrary/서재 상단 띠',
  component: PublicLibraryHeader,
  parameters: { nextjs: { appDirectory: true }, layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <Provider>
        <div>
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
    analysisHistory: history,
    publicTasteTest: {
      slug: 'habit',
      name: '읽기가 습관이 된 사람',
    },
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
    hasShareableBooks: true,
  },
} satisfies Meta<typeof PublicLibraryHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Owner: Story = { name: '주인(나)' };

/** 로그인 안 한 방문자 — 오른쪽은 "나는?" 배너, 이름 아래 공개 근거 책 세 권 */
export const Guest: Story = {
  name: '비로그인 방문자',
  args: {
    isOwnProfile: false,
    currentUserId: undefined,
    analyzableBookCount: 0,
    tasteAnalysisRemaining: 0,
  },
};

/** 로그인한 방문자 — 케미 배너(주) + 성향 테스트(보조), 주인이 공개한 테스트 결과 칩 */
export const MemberVisitor: Story = {
  name: '로그인 방문자',
  args: {
    isOwnProfile: false,
    currentUserId: 'u2',
    compatibilityBookCount: 8,
    analysisHistory: [],
    analyzableBookCount: 0,
    tasteAnalysisRemaining: 0,
  },
};
