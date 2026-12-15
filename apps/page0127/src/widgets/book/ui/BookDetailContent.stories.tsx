import { useState } from 'react';

import { Button, PageContainer } from '@repo/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { createTestBook } from '@/entities/book/model/createTestBook';
import { commentKeys } from '@/entities/comment';
import { CurrentUserProvider } from '@/entities/user';
import { userKeys } from '@/entities/user/model/queryKeys';

import { StoryLinkBanner } from '@/widgets/story/ui/StoryLinkBanner';

import { bookInfoMeKey } from '../model/bookInfoMe';
import { BookDetailContent } from './BookDetailContent';
import { BookDetailBackLink, BookDetailLayout } from './BookDetailLayout';
import { BookInfoActionRow } from './BookInfoActionRow';
import { BookPublisherDetails } from './BookPublisherDetails';
import { BookRatingSummary, BookReaderReviews } from './BookReaderReviews';
import { ReaderProfiles } from './ReaderProfiles';

import type { ReaderEntry } from '../model/bookReaders';
import type { BookStats } from '@/entities/book/model/bookStats';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';

const book = createTestBook({
  id: 'example-reading-record',
  isbn: '9791130646381',
  title: '이처럼 사소한 것들',
  author: '클레어 키건 저/홍한별 역',
  publisher: '다산책방',
  pub_date: '2023-11-27',
  category: '소설/시/희곡',
  page_count: 132,
  cover_image: 'https://image.yes24.com/goods/123400303/XL',
  source: 'yes24',
  provider_item_id: '123400303',
  start_date: '2026-12-04',
  completed_date: '2026-12-04',
  rating: 5,
  is_life_book: true,
  one_line_review: '은유적 표현... 이건 소설인가 시인가...',
});

const yes24Rating = {
  score: 9.3,
  href: 'https://www.yes24.com/product/goods/123400303',
};

const followingReaders: ReaderEntry[] = [
  {
    profile: {
      id: 'reader-one',
      nickname: '문장수집가',
      username: 'reader-munjang',
      photo_url: null,
    },
    status: 'completed',
    bookId: '8c05dbd1-1750-4ff1-90cd-a1498df40bb1',
    isLifeBook: true,
  },
  {
    profile: {
      id: 'reader-two',
      nickname: '책갈피',
      username: 'reader-bookmark',
      photo_url: null,
    },
    status: 'completed',
    bookId: '8c05dbd1-1750-4ff1-90cd-a1498df40bb2',
    isLifeBook: false,
  },
];

const manyLifeBookReaders: ReaderEntry[] = [
  ...followingReaders.map((reader) => ({ ...reader, isLifeBook: true })),
  ...[
    '느린독자',
    '연두서재',
    '종이산책',
    '소소한페이지',
    '밤의문장',
    '고요한책방',
    '밑줄노트',
    '여백수집가',
    '오후독서',
    '다음장',
  ].map((nickname, index): ReaderEntry => ({
    profile: {
      id: `life-book-reader-${index + 1}`,
      nickname,
      username: `example-reader-${index + 1}`,
      photo_url: null,
    },
    status: 'completed',
    bookId: `8c05dbd1-1750-4ff1-90cd-a1498df40b${String(index + 3).padStart(2, '0')}`,
    isLifeBook: true,
  })),
];

const mixedLifeBookReaders = manyLifeBookReaders.map((reader, index) => ({
  ...reader,
  isLifeBook: index % 3 === 0,
}));

const catalogBook = { ...book, id: '93e3b30f-274e-4081-81ac-f752476cebb5' };
const catalogHref =
  'https://page0127.com/books/info/93e3b30f-274e-4081-81ac-f752476cebb5';

const views = [
  { value: 'catalog', label: '전체 도서' },
  { value: 'owner', label: '내 책장' },
  { value: 'visitor', label: '공개 책장' },
] as const;
type View = (typeof views)[number]['value'];

const storyBanner = (
  <StoryLinkBanner
    href='https://page0127.com/blog/small-things-like-these'
    story={{
      title:
        '이처럼 사소한 것들 줄거리와 인물관계도｜클레어 키건, 작은 것들에 담긴 은유',
      description:
        '인물과 소품, 마음에 남는 장면을 짚고 필사할 문장을 모았어요.',
      kind: 'review',
      leadStat: null,
      mapImage: null,
      mapCards: [],
      shareImage: {
        src: 'https://sjngwxtykqhlsvxcyqah.supabase.co/storage/v1/object/public/story-images/9f5718a3-e44a-435f-853c-eb11ae3be8ab.png',
        width: 1200,
        height: 630,
        alt: '',
      },
      coverImage: null,
      coverPosition: '50% 50%',
    }}
  />
);

const Preview = ({
  view,
  onViewChange,
  longReview = false,
  showContents = false,
  readerItems = followingReaders,
}: {
  view: View;
  onViewChange?: (view: View) => void;
  longReview?: boolean;
  showContents?: boolean;
  readerItems?: ReaderEntry[];
}) => {
  const isOwner = view === 'owner';
  const isCatalog = view === 'catalog';
  const sampleDetails = {
    description: showContents
      ? '화면 배치를 확인하기 위한 책 소개입니다.'
      : book.description,
    toc: showContents ? '예시 1장\n예시 2장\n옮긴이의 말' : null,
  };
  const readingRecord = {
    ...book,
    ...sampleDetails,
    one_line_review: longReview
      ? `짧은 이야기인데도 책을 덮고 나서 한참을 생각하게 됐다.\n\n${'공백없이이어지는긴한줄평'.repeat(5)}`
      : book.one_line_review,
  };
  const readerCount = readerItems.length;
  const ratingStats: BookStats & { lifeBookCount: number } = {
    avgRating: 5,
    ratingCount: readerCount,
    completedCount: readerCount,
    ratingDistribution: [0, 0, 0, 0, readerCount],
    lifeBookCount: readerItems.filter((reader) => reader.isLifeBook).length,
  };
  const readers = (
    <ReaderProfiles items={readerItems} total={readerCount} isLoggedIn />
  );
  const [queryClient] = useState(() => {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity } },
    });
    const viewerId = 'preview-viewer';
    client.setQueryData(userKeys.me(), {
      id: viewerId,
      email: 'reader@example.test',
    });
    client.setQueryData(bookInfoMeKey(book.isbn, viewerId), {
      isInLibrary: isCatalog,
      record: isCatalog ? { id: 'my-book', status: 'reading' } : null,
      myBook: null,
      readers: { items: [], total: 0 },
    });
    client.setQueryData(
      [...commentKeys.byTarget({ type: 'book', id: book.id }), 'stream'],
      {
        pages: [
          {
            items: [
              {
                kind: 'comment',
                id: 'example-comment',
                userId: 'example-reader',
                parentCommentId: null,
                content: '저도 마지막 장면이 오래 남았어요.',
                user: {
                  id: 'example-reader',
                  nickname: '예시 리더',
                  username: null,
                  photoUrl: null,
                },
                createdAt: '2026-12-05T03:00:00.000Z',
                updatedAt: '2026-12-05T03:00:00.000Z',
              },
            ],
            hasMore: false,
          },
        ],
        pageParams: [undefined],
      }
    );
    return client;
  });

  return (
    <QueryClientProvider client={queryClient}>
      <CurrentUserProvider>
        <PageContainer>
          {onViewChange && (
            <nav
              className='mb-5 flex flex-wrap gap-2 border-b border-line pb-4'
              aria-label='책장 화면 비교'
            >
              {views.map(({ value, label }) => (
                <Button
                  key={value}
                  variant={view === value ? 'default' : 'outline'}
                  aria-pressed={view === value}
                  onClick={() => onViewChange(value)}
                >
                  {label}
                </Button>
              ))}
            </nav>
          )}
          <div className='mb-6'>
            <BookDetailBackLink
              href={
                isCatalog
                  ? 'https://page0127.com/books/all'
                  : 'https://page0127.com/stronger_khj'
              }
            >
              {isCatalog
                ? '전체 도서'
                : isOwner
                  ? '내 서재'
                  : 'stronger_khj님의 서재'}
            </BookDetailBackLink>
          </div>
          {isCatalog ? (
            <BookDetailLayout
              book={book}
              pageCount={book.page_count}
              readers={readers}
            >
              <BookInfoActionRow book={catalogBook} />
              {storyBanner}
              <BookReaderReviews
                book={catalogBook}
                reviews={[
                  {
                    review: '한 사람은 사소한 친절들이 모여 만들어진다.',
                    rating: 5,
                    completedYear: 2026,
                    readCount: 1,
                  },
                  {
                    review: '은유적 표현... 이건 소설인가 시인가...',
                    rating: 5,
                    completedYear: 2026,
                    readCount: 1,
                  },
                ]}
                totalCount={2}
                yes24Rating={yes24Rating}
                ratingStats={ratingStats}
              />
              <BookPublisherDetails {...sampleDetails} />
            </BookDetailLayout>
          ) : (
            <BookDetailContent
              book={readingRecord}
              recordOwnerName='stronger_khj'
              isOwner={isOwner}
              publicStats={ratingStats}
              followingReadersSlot={readers}
              bookActions={!isOwner && <BookInfoActionRow book={catalogBook} />}
              recordActions={
                <div className='flex gap-2'>
                  <Button variant='outline' disabled>
                    기록 공유
                  </Button>
                  {isOwner && <Button disabled>기록 수정</Button>}
                </div>
              }
              bookInfoHref={catalogHref}
            >
              {storyBanner}
            </BookDetailContent>
          )}
        </PageContainer>
      </CurrentUserProvider>
    </QueryClientProvider>
  );
};

const ComparisonPreview = () => {
  const [view, setView] = useState<View>('catalog');
  return <Preview key={view} view={view} onViewChange={setView} />;
};

const meta = {
  title: 'Widgets/Book/서재 책 상세',
  id: 'library-book-detail',
  component: Preview,
  parameters: { layout: 'fullscreen', nextjs: { appDirectory: true } },
} satisfies Meta<typeof Preview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Owner: Story = {
  name: '내 서재',
  args: { view: 'owner' },
};

export const Visitor: Story = {
  name: '공개 책장',
  args: { view: 'visitor' },
};

export const Comparison: Story = {
  name: '전체 도서와 서재 책 상세 비교',
  args: { view: 'catalog' },
  render: () => <ComparisonPreview />,
};

export const LongReview: Story = {
  name: '긴 한줄평과 목차 예시',
  args: { view: 'owner', longReview: true, showContents: true },
};

export const ManyLifeBookReaders: Story = {
  name: '인생책으로 고른 리더 12명 예시',
  args: { view: 'catalog', readerItems: manyLifeBookReaders },
};

export const ReaderLifeBookBadges: Story = {
  name: '리더 프로필과 인생책 표시',
  args: { view: 'catalog', readerItems: mixedLifeBookReaders },
};

export const WideCover: Story = {
  name: '가로가 넓은 책 표지',
  args: { view: 'catalog' },
  render: () => (
    <PageContainer>
      <BookDetailLayout
        book={createTestBook({
          title: '100 인생 그림책 (알라딘 리커버 특별판)',
          author: '하이케 팔러 저 / 발레리오 비달리 그림 / 김서정 역',
          publisher: '사계절',
          pub_date: '2019-02-22',
          category: '에세이 > 사진/그림 에세이',
          isbn: '9791160944426',
          source: 'yes24',
          provider_item_id: '69747499',
          cover_image: 'https://image.yes24.com/goods/69747499/XL',
        })}
        pageCount={212}
        readers={
          <ReaderProfiles
            items={followingReaders.slice(0, 1)}
            total={1}
            isLoggedIn
          />
        }
      >
        {null}
      </BookDetailLayout>
    </PageContainer>
  ),
};

export const RatingDistribution: Story = {
  name: '별점 분포 예시',
  args: { view: 'catalog' },
  render: () => (
    <div className='mx-auto max-w-3xl'>
      <BookRatingSummary
        avgRating={4.2}
        ratingCount={200}
        completedCount={200}
        lifeBookCount={24}
        ratingDistribution={[4, 8, 18, 80, 90]}
        yes24Rating={yes24Rating}
      />
    </div>
  ),
};
