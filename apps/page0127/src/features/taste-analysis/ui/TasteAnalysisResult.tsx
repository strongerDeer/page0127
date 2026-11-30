import Link from 'next/link';

import { Button } from '@repo/ui';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui';
import { BookCover, PageContainer, PageHeader } from '@repo/ui';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Heart,
  Rocket,
  Sprout,
  Star,
  Target,
} from 'lucide-react';

import { toCoverSource } from '@/entities/book';
import {
  getPersonalityColor,
  getPersonalityFamilyName,
} from '@/entities/taste-analysis/model/personalityTypes';

import { ShareSheetButton } from '@/features/share';

import { TasteEvidenceList } from './TasteEvidenceList';
import { TasteHistoryTrail } from './TasteHistoryTrail';

import type { TasteAnalysisWithRecommendations } from '@/entities/taste-analysis/types';
import type { ComponentProps } from 'react';

/** 공유 이미지를 그리는 동안 — 근거 책 표지를 받아 그려서 1~2초 걸린다 */
const TASTE_LOADING = {
  title: '취향 분석 이미지를 그리고 있어요',
  wait: '성향과 근거 책을 옮겨 적는 중…',
  slow: '책 표지를 하나씩 붙이는 중이에요. 조금만 기다려 주세요.',
};

type TasteAnalysisResultProps = {
  analysis: TasteAnalysisWithRecommendations;
  username: string;
  /** 내 분석 이력(최신순) — 2회부터 분석 기록, 성향이 두 가지 이상이면 '취향의 변화'도 보여 준다 */
  history?: ComponentProps<typeof TasteHistoryTrail>['history'];
};

/**
 * 독서 취향 분석 결과 컴포넌트
 *
 * 카피·아이콘 원칙 (00_docs/07 §5):
 * - 이모지 헤딩(🤖📖⭐💚💔📊💯🌱🚀)을 쓰지 않는다 → lucide 단색 아이콘
 * - "당신"을 쓰지 않는다 (AI 프롬프트의 문체 지침에서도 금지했다)
 *
 * 학습 포인트:
 * - AI 분석 결과 시각화
 * - 추천 도서를 타입별로 구분하여 표시
 */
export const TasteAnalysisResult = ({
  analysis,
  username,
  history = [],
}: TasteAnalysisResultProps) => {
  const {
    personality_type,
    personality_description,
    preference_profile,
    recommendations,
  } = analysis;
  // 근거 없는 옛 분석(2026-10-25 이전)은 빈 배열 — 근거 영역이 통째로 빠진다
  const evidence = preference_profile.evidence ?? [];
  // 주제마다 근거가 된 책 수 — 태그와 근거 책이 서로 이어지게
  const topicCounts = evidence
    .flatMap((item) => item.topics)
    .reduce<Record<string, number>>(
      (counts, topic) => ({ ...counts, [topic]: (counts[topic] ?? 0) + 1 }),
      {}
    );

  return (
    <PageContainer>
      <PageHeader
        className='mb-8'
        above={
          <Button asChild variant='outline' size='sm'>
            <Link href={`/${username}`}>
              <ArrowLeft className='h-4 w-4' />내 서재로
            </Link>
          </Button>
        }
        title='독서 취향 분석'
        description={`${new Date(analysis.created_at).toLocaleDateString(
          'ko-KR'
        )} 분석 · 완독한 책 ${analysis.analyzed_books_count}권을 읽었어요`}
      />

      {/* 1. 독서 성향 */}
      <Card className='mb-6'>
        <CardHeader>
          <CardTitle
            role='heading'
            aria-level={2}
            className='flex items-center gap-2 text-base'
          >
            <BookOpen className='h-4.5 w-4.5 text-text-subtle' />
            독서 성향
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* "가장 가까운 타입" — 16개 중 하나로 단정해 꽂는 게 아니라 지금 기록의 대표라는 뜻.
              근거 제한(판단의 한계)과 짝을 이루는 화면 쪽 표현이다(2026-11-29 프롬프트 점검) */}
          <p className='mb-2 text-sm text-text-subtle'>
            지금 기록과 가장 가까운 타입이에요
          </p>
          <div className='mb-4 flex items-stretch gap-3 rounded-lg bg-sunken px-4 py-3'>
            <div
              className='w-1 shrink-0 rounded-full'
              style={{ backgroundColor: getPersonalityColor(personality_type) }}
            />
            <div className='flex flex-col justify-center'>
              <p className='text-lg font-bold text-text-strong'>
                {personality_type}
              </p>
              <PersonalityFamilyLine typeName={personality_type} />
            </div>
          </div>
          <p className='whitespace-pre-wrap leading-relaxed text-text-body'>
            {personality_description}
          </p>
          {/* 취향의 변화·분석 기록 — 서재 머리 카드에서 옮겨 왔다(명함은 지금 성향만 말한다).
              성향이 한 가지뿐이어도 지난 회차로 갈 수 있게 2회부터 보인다 */}
          {history.length > 1 && (
            <div className='mt-6 border-t border-line-soft pt-5'>
              <TasteHistoryTrail history={history} currentId={analysis.id} />
            </div>
          )}
          {evidence.length > 0 && (
            <div className='mt-6 border-t border-line-soft pt-5'>
              <TasteEvidenceList evidence={evidence} />
            </div>
          )}
          {/* 공유 — 이미지는 성향·설명 첫 문장·공개 근거 책 3권(HJ B안, 2026-11-27).
              이 화면은 본인만 열리므로 링크는 내 서재로 보낸다(서재 머리 카드에 같은 성향이 보인다) */}
          <div className='mt-6 flex justify-center border-t border-line-soft pt-5'>
            <ShareSheetButton
              location='taste'
              path={`/${username}`}
              imagePath={`/dashboard/taste-analysis/${analysis.id}/story-image`}
              fileName={`page0127-taste-${username}.png`}
              title={`${personality_type} · AI 독서 성향`}
              sheetTitle='취향 분석 공유하기'
              triggerLabel='취향 분석 공유하기'
              loadingMessages={TASTE_LOADING}
              description='이미지에는 공개한 책만 담겨요. 링크는 내 서재로 가요.'
            />
          </div>
        </CardContent>
      </Card>

      {/* 2. 선호도 프로필 */}
      <Card className='mb-6'>
        <CardHeader>
          <CardTitle
            role='heading'
            aria-level={2}
            className='flex items-center gap-2 text-base'
          >
            <Star className='h-4.5 w-4.5 text-text-subtle' />
            선호도 프로필
          </CardTitle>
        </CardHeader>
        <CardContent className='space-y-6'>
          {/* 좋아하는 것 */}
          <div>
            <h3 className='mb-3 flex items-center gap-1.5 font-medium text-primary'>
              <Heart className='h-4 w-4' />
              좋아하는 것
            </h3>
            <div className='space-y-3'>
              <TagRow
                label='주제'
                tags={preference_profile.liked.topics}
                counts={topicCounts}
              />
              <TagRow label='스타일' tags={preference_profile.liked.styles} />
              <TagRow label='구조' tags={preference_profile.liked.structures} />
            </div>
          </div>

          {/* 덜 끌리는 것 — "피하는 것"은 단정적이라 표현을 눅였다.
              낮은 별점 책이 모자라면 AI 가 빈 배열을 주고(프롬프트 규칙), 그땐 영역째 숨긴다 */}
          {(preference_profile.disliked.topics.length > 0 ||
            preference_profile.disliked.styles.length > 0) && (
            <div>
              <h3 className='mb-3 font-medium text-text-subtle'>
                덜 끌리는 것
              </h3>
              <div className='space-y-3'>
                <TagRow
                  label='주제'
                  tags={preference_profile.disliked.topics}
                  muted
                />
                <TagRow
                  label='스타일'
                  tags={preference_profile.disliked.styles}
                  muted
                />
              </div>
            </div>
          )}

          {/* 기타 패턴 — 근거가 없는 칸은 null 로 와서 줄째로 숨긴다. 전부 없으면 상자째 */}
          <PatternBox patterns={preference_profile.patterns} />
        </CardContent>
      </Card>

      {/* 3. 맞춤 추천 도서 */}
      <div className='space-y-6'>
        <RecommendationSection
          icon={<Target className='h-4.5 w-4.5 text-text-subtle' />}
          title='성향 맞춤 추천'
          description='지금까지 읽어온 책들과 결이 비슷해서 골라봤어요'
          books={recommendations.match}
        />
        <RecommendationSection
          icon={<Sprout className='h-4.5 w-4.5 text-text-subtle' />}
          title='성향 확장 추천'
          description='좋아하는 영역과 맞닿아 있지만, 아직 안 읽어본 결이에요'
          books={recommendations.expand}
        />
        <RecommendationSection
          icon={<Rocket className='h-4.5 w-4.5 text-text-subtle' />}
          title='챌린지 추천'
          description='지금까지는 잘 안 읽었지만, 이 책장이라면 좋아할 것 같아요'
          books={recommendations.challenge}
        />
      </div>
    </PageContainer>
  );
};

// 태그 한 줄 — 라벨 + pill 목록
type TagRowProps = {
  label: string;
  tags: string[];
  muted?: boolean;
  /** 태그마다 근거가 된 책 수 — 있으면 "관계 · 2권" */
  counts?: Record<string, number>;
};

const TagRow = ({ label, tags, muted, counts }: TagRowProps) => {
  if (!tags || tags.length === 0) return null;

  return (
    <div>
      <p className='text-sm text-text-subtle'>{label}</p>
      <div className='mt-1.5 flex flex-wrap gap-2'>
        {tags.map((tag) => (
          <span
            key={tag}
            className={`rounded-full border border-line px-3 py-1 text-sm ${
              muted ? 'text-text-subtle' : 'text-text-body'
            }`}
          >
            {tag}
            {counts?.[tag] ? (
              <span className='text-text-subtle'> · {counts[tag]}권</span>
            ) : null}
          </span>
        ))}
      </div>
    </div>
  );
};

// 추천 도서 섹션 컴포넌트
type RecommendationSectionProps = {
  icon: React.ReactNode;
  title: string;
  description: string;
  books: Array<{
    id?: string;
    title: string;
    author: string | null;
    cover_image: string | null;
    provider_item_id?: string | null;
    isbn: string | null;
    reason: string;
    /** 보러 가기 — 도서 정보 또는 담기 화면. 서버에서 붙여 준다(attachRecommendationHrefs) */
    href?: string | null;
  }>;
};

const RecommendationSection = ({
  icon,
  title,
  description,
  books,
}: RecommendationSectionProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle
          role='heading'
          aria-level={2}
          className='flex items-center gap-2 text-base'
        >
          {icon}
          {title}
        </CardTitle>
        <p className='text-sm text-text-subtle'>{description}</p>
      </CardHeader>
      <CardContent>
        <div className='space-y-4'>
          {books && books.length > 0 ? (
            books.map((book) => (
              <div
                key={book.id}
                className='flex gap-4 border-t border-line-soft pt-4 first:border-0 first:pt-0'
              >
                {/* 표지가 없으면 아무것도 그리지 않는다 — 추천 목록이라 빈 상자를
                    세우지 않는다. 그래서 BookCover 의 대체 조판을 쓰지 않고 가드를 남긴다 */}
                {book.cover_image &&
                  // 판형을 크롭하지 않는다 — 높이만 고정하고 너비는 원본 비율대로
                  (book.href ? (
                    <Link href={book.href} tabIndex={-1} className='shrink-0'>
                      <BookCover
                        {...toCoverSource(book)}
                        title={book.title}
                        decorative
                        size='lg'
                      />
                    </Link>
                  ) : (
                    <BookCover
                      {...toCoverSource(book)}
                      title={book.title}
                      decorative
                      size='lg'
                    />
                  ))}
                <div className='flex-1'>
                  <h3 className='font-medium text-text-strong'>
                    {/* 도서 정보에 있으면 그 화면으로, 없으면 담기 화면으로 (A안, 2026-11-29 HJ) */}
                    {book.href ? (
                      <Link
                        href={book.href}
                        className='underline-offset-2 hover:text-primary hover:underline'
                      >
                        {book.title}
                      </Link>
                    ) : (
                      book.title
                    )}
                  </h3>
                  {book.author && (
                    <p className='text-sm text-text-subtle'>{book.author}</p>
                  )}
                  <p className='mt-2 text-sm leading-relaxed text-text-body'>
                    {book.reason}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className='py-4 text-center text-text-subtle'>
              추천 도서가 없어요.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

/**
 * 타입 이름 아래 계열 줄 — 세분화 이전 분석(personality_type 이 곧 계열 이름)과
 * 카탈로그 밖 이름(AI 드리프트)에는 그리지 않는다.
 */
const PersonalityFamilyLine = ({ typeName }: { typeName: string }) => {
  const family = getPersonalityFamilyName(typeName);
  if (!family || family === typeName) return null;
  return (
    <p className='mt-0.5 flex items-center gap-1.5 text-xs text-text-subtle'>
      <span
        aria-hidden='true'
        className='h-2 w-2 rounded-full'
        style={{ backgroundColor: getPersonalityColor(typeName) }}
      />
      {family} 계열
    </p>
  );
};

/** 독서 패턴 상자 — null(근거 없음)은 줄째로, 전부 없으면 상자째 숨긴다 */
const PatternBox = ({
  patterns,
}: {
  patterns: TasteAnalysisWithRecommendations['preference_profile']['patterns'];
}) => {
  const rows = [
    ['선호 페이지 수', patterns.page_count_preference],
    ['선호 저자 유형', patterns.author_type],
    ['선호 출판 시기', patterns.publication_period],
  ].filter((row): row is [string, string] => Boolean(row[1]));
  if (rows.length === 0) return null;

  return (
    <div className='rounded-lg bg-sunken p-4'>
      <h3 className='mb-2 flex items-center gap-1.5 font-medium text-text-strong'>
        <BarChart3 className='h-4 w-4 text-text-subtle' />
        독서 패턴
      </h3>
      <div className='space-y-1 text-sm text-text-body'>
        {rows.map(([label, value]) => (
          <p key={label}>
            {label}: {value}
          </p>
        ))}
      </div>
    </div>
  );
};
