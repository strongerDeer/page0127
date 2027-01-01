import Link from 'next/link';

import { BookCover } from '@repo/ui';

import { toCoverSource } from '@/entities/book';

import type { BookRecommendation } from '@/entities/taste-analysis/types';

type RecommendedBook = Pick<
  BookRecommendation,
  'id' | 'title' | 'author' | 'cover_image' | 'provider_item_id' | 'reason'
> & {
  /** 보러 가기 — 도서 정보 또는 담기 화면. 서버에서 붙여 준다(attachRecommendationHrefs) */
  href?: string | null;
};

type Group = {
  key: 'match' | 'expand' | 'challenge';
  label: string;
  description: string;
  books: RecommendedBook[];
};

const GROUPS: Omit<Group, 'books'>[] = [
  {
    key: 'match',
    label: '성향 맞춤',
    description: '지금까지 읽어 온 책들과 결이 비슷해서 골라 봤어요',
  },
  {
    key: 'expand',
    label: '성향 확장',
    description: '좋아하는 영역과 맞닿아 있지만, 아직 안 읽어 본 결이에요',
  },
  {
    key: 'challenge',
    label: '챌린지',
    description: '지금까지는 잘 안 읽었지만, 이 책장이라면 좋아할 것 같아요',
  },
];

type RecommendationGroupsProps = Record<Group['key'], RecommendedBook[]> & {
  actions?: Record<string, React.ReactNode>;
};

/**
 * 다음에 읽을 책 — 맞춤·확장·챌린지를 소제목으로 나눠 모두 펼친다.
 *
 * 처음엔 탭이었는데(한 번에 한 종류) HJ 12/4 "탭 말고 그냥 펼쳐 줘" — 종류마다 1~2권이라
 * 누르지 않고 한눈에 보는 편이 낫다. 빈 종류는 소제목째 빼고, 전부 비면 영역째 그리지 않는다.
 * 클릭 상태가 없어져 서버 컴포넌트로 남는다(클라이언트 JS 0).
 */
export const RecommendationGroups = (props: RecommendationGroupsProps) => {
  const groups = GROUPS.map((g) => ({
    ...g,
    books: props[g.key] ?? [],
  })).filter((g) => g.books.length > 0);
  if (groups.length === 0) return null;

  return (
    <div className='mt-4 space-y-8'>
      {groups.map((group) => (
        <section key={group.key}>
          <h3 className='text-sm font-semibold text-primary'>{group.label}</h3>
          <p className='mt-0.5 text-sm break-keep text-text-subtle'>
            {group.description}
          </p>
          <ul className='mt-3 space-y-5'>
            {group.books.map((book) => (
              <RecommendedBookItem
                key={book.id}
                book={book}
                actions={props.actions?.[book.id]}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

const RecommendedBookItem = ({
  book,
  actions,
}: {
  book: RecommendedBook;
  actions?: React.ReactNode;
}) => (
  <li className='flex gap-4'>
    {/* 표지가 없으면 빈 상자를 세우지 않는다 */}
    {book.cover_image &&
      (book.href ? (
        <Link href={book.href} tabIndex={-1} className='shrink-0'>
          <BookCover
            {...toCoverSource(book)}
            title={book.title}
            decorative
            size='md'
          />
        </Link>
      ) : (
        <BookCover
          {...toCoverSource(book)}
          title={book.title}
          decorative
          size='md'
        />
      ))}
    <div className='min-w-0 flex-1'>
      <h4 className='font-semibold break-keep text-text-strong'>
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
      </h4>
      {book.author && <p className='text-sm text-text-subtle'>{book.author}</p>}
      <p className='mt-1.5 text-sm leading-relaxed break-keep text-text-body'>
        {book.reason}
      </p>
      {actions}
    </div>
  </li>
);
