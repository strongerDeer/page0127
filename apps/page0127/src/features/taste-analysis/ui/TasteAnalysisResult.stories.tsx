import { TasteAnalysisResult } from './TasteAnalysisResult';

import type { TasteAnalysisWithRecommendations } from '@/entities/taste-analysis/types';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';

// 표지는 비워 둔다 — BookCover 가 제목을 조판한다(스토리는 외부 이미지에 기대지 않는다)
const rec = (
  id: string,
  type: 'match' | 'expand' | 'challenge',
  title: string,
  author: string,
  reason: string
) => ({
  id,
  taste_analysis_id: 'a1',
  recommendation_type: type,
  isbn: '',
  title,
  author,
  publisher: null,
  cover_image: null,
  provider_item_id: null,
  category: null,
  reason,
  display_order: 1,
  created_at: '2026-12-04T00:00:00Z',
});

const ANALYSIS: TasteAnalysisWithRecommendations = {
  id: 'a1',
  user_id: 'u1',
  personality_type: '일의 기술을 모으는 사람',
  personality_description:
    '책장을 보면 **일하는 방식과 태도**를 다룬 책에 유독 높은 별점을 주셨어요. 『아주 작은 습관의 힘』과 『돈의 심리학』처럼 ==읽고 나서 바로 해 볼 수 있는 책==을 오래 곁에 두시는 편이에요.\n\n실무서만 읽는 건 아니에요. 소설도 꾸준히 읽으시지만, 별점이 높은 건 대부분 삶의 방식을 조금이라도 바꿔 준 책이었어요. 최근 1년은 기획과 글쓰기에 관한 책이 부쩍 늘었는데, 일의 범위가 넓어지면서 생각을 정리하는 도구를 찾고 계신 것 같아요. 한 권을 다 읽고 나면 메모를 남기는 습관도 보여요.',
  preference_profile: {
    liked: {
      topics: ['일하는 방식', '글쓰기', '습관', '돈과 태도'],
      styles: ['실무자의 경험담', '짧은 장으로 끊어 읽기'],
      structures: ['챕터별 독립적'],
    },
    disliked: { topics: ['긴 역사 서사'], styles: [], structures: [] },
    patterns: {
      page_count_preference: '250-400',
      author_type: '현업 실무자',
      publication_period: null,
    },
    headline: '책을 내일 바꿀 한 가지로 읽는 사람',
    recent_shift:
      '예전 인생책은 마음을 다독이는 에세이가 많았는데, 요즘은 기획과 글쓰기처럼 일의 도구가 되는 책이 부쩍 늘었어요. 쉬어 가는 책에서 써먹는 책으로 무게가 옮겨 온 셈이에요.',
    evidence: [
      {
        book_id: 'b1',
        title: '아주 작은 습관의 힘',
        cover_image: null,
        reason: '바로 써먹는 작은 변화를 찾는 시선',
        topics: ['습관', '일하는 방식'],
      },
      {
        book_id: 'b2',
        title: '돈의 심리학',
        cover_image: null,
        reason: '돈을 태도의 문제로 읽는 눈',
        topics: ['돈과 태도'],
      },
      {
        book_id: 'b3',
        title: '유난한 도전',
        cover_image: null,
        reason: '팀이 일하는 방식을 현장에서 배우려는 마음',
        topics: ['일하는 방식', '글쓰기'],
      },
    ],
  },
  analyzed_books_count: 50,
  analysis_model: 'claude-sonnet-5-5',
  cost_in_cents: 8,
  created_at: '2026-12-04T00:00:00Z',
  updated_at: '2026-12-04T00:00:00Z',
  recommendations: {
    match: [
      rec(
        'r1',
        'match',
        '일을 잘한다는 것',
        '야마구치 슈',
        '실무서를 고를 때 ‘바로 쓸 수 있는가’를 보시는 책장이라, 감각과 기술을 나눠 설명하는 이 책이 다음 한 권으로 잘 맞아요.'
      ),
      rec(
        'r2',
        'match',
        '함께 자라기',
        '김창준',
        '팀이 일하는 방식에 관심이 많으셔서, 실무자의 경험으로 배우는 법을 다룬 이 책도 오래 곁에 두실 것 같아요.'
      ),
    ],
    expand: [
      rec(
        'r3',
        'expand',
        '도둑맞은 집중력',
        '요한 하리',
        '습관 책을 좋아하시는데, 집중을 개인이 아닌 환경의 문제로 넓혀 보는 책이에요.'
      ),
    ],
    challenge: [
      rec(
        'r4',
        'challenge',
        '이처럼 사소한 것들',
        '클레어 키건',
        '짧은 장으로 끊어 읽는 걸 좋아하셔서, 120쪽 안에 한 사람의 선택을 담은 이 소설은 부담 없이 도전해 볼 만해요.'
      ),
    ],
  },
};

const HISTORY = [
  {
    id: 'a1',
    personality_type: '일의 기술을 모으는 사람',
    created_at: '2026-12-04T00:00:00Z',
  },
  {
    id: 'a0',
    personality_type: '마음의 지도를 그리는 사람',
    created_at: '2026-11-16T00:00:00Z',
  },
];

const meta = {
  title: 'Features/TasteAnalysis/TasteAnalysisResult',
  component: TasteAnalysisResult,
  parameters: { layout: 'fullscreen' },
  args: { analysis: ANALYSIS, username: 'reader', history: HISTORY },
} satisfies Meta<typeof TasteAnalysisResult>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** 근거·추천이 없는 옛 분석(2026-10-25 이전, 계열 이름만 있던 시절) — 그림은 계열 대표, 테스트 글·빈 영역은 통째로 빠진다 */
export const LegacyAnalysis: Story = {
  args: {
    history: [],
    analysis: {
      ...ANALYSIS,
      personality_type: '내일의 나를 준비하는 사람',
      personality_description:
        '책장을 보면 일하는 방식과 태도를 다룬 책에 유독 높은 별점을 주셨어요. 『아주 작은 습관의 힘』과 『돈의 심리학』처럼 읽고 나서 바로 해 볼 수 있는 책을 오래 곁에 두시는 편이에요. 실무서만 읽는 건 아니에요. 소설도 꾸준히 읽으시지만, 별점이 높은 건 대부분 삶의 방식을 조금이라도 바꿔 준 책이었어요. 최근 1년은 기획과 글쓰기에 관한 책이 부쩍 늘었어요.',
      preference_profile: {
        ...ANALYSIS.preference_profile,
        evidence: undefined,
        headline: undefined,
        recent_shift: undefined,
        disliked: { topics: [], styles: [], structures: [] },
      },
      recommendations: { match: [], expand: [], challenge: [] },
    },
  },
};
