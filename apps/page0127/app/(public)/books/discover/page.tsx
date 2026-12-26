import Image from 'next/image';

import { Avatar, AvatarFallback, AvatarImage } from '@repo/ui';
import {
  Archive,
  Award,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  Info,
  Mail,
  Megaphone,
  Network,
  Settings,
  Sparkles,
  UserSearch,
  UsersRound,
} from 'lucide-react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import {
  BookMessageIcon,
  GrowingShelfIcon,
  OfficialShelfIcon,
} from '@/shared/ui/BookMenuIcons';
import { CardArrow } from '@/shared/ui/CardArrow';
import { IntentPrefetchLink as Link } from '@/shared/ui/IntentPrefetchLink';

import { nameInitials } from '@/entities/profile/model/displayName';
import { getMyLibraryLinks } from '@/entities/profile/model/myLibraryLinks';
import {
  OFFICIAL_USERNAME,
  PUBLIC_SHELF_LABEL,
} from '@/entities/profile/model/officialLibrary';
import { ProfileLink } from '@/entities/profile/ui/ProfileLink';
import { getPublishedStories } from '@/entities/story/server';
import { StoryPreviewImage } from '@/entities/story/ui/StoryPreviewImage';

import { getShellUser } from '@/widgets/AppShell';

import { LogoutButton, UpdatesCount } from './AccountActions';
import { readingPicks } from './readingPicks';

import type { LucideIcon } from 'lucide-react';

export const metadata = {
  title: '둘러보기 | page0127.',
  description:
    '책 이야기와 전시, 온라인 필사, 독서인 빙고와 공개 서재를 둘러보세요.',
  alternates: { canonical: '/books/discover' },
};

const icons = {
  quotes: Archive,
  recap: CalendarDays,
  badges: Award,
  taste: Sparkles,
  room: GrowingShelfIcon,
};
type Item = [string, string, LucideIcon];
const services: Item[] = [
  ['공지·업데이트', '/updates', Megaphone],
  ['서비스 소개', '/about', Info],
  ['문의', '/contact', Mail],
];
const play = [
  ['온라인 필사', '/typing/little-prince', 'little-prince', '어린 왕자'],
  [
    '온라인 필사',
    '/typing/christmas-carol',
    'christmas-carol',
    '크리스마스 캐럴',
  ],
  ['오늘의 문장', '/sentence', 'sentence', '당근을 뽑으면, 오늘의 한 문장'],
  [
    '독서 성향 테스트',
    '/taste-test?from=toc',
    'taste-test',
    '책을 고르면 내 취향이 보여요',
  ],
  [
    '독서인 빙고',
    '/book-bingo?from=toc',
    'book-bingo',
    '16칸 중 몇 개가 내 얘기일까요?',
  ],
] as const;
const card =
  'group min-w-0 overflow-hidden rounded-2xl border border-line bg-card transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const row =
  'flex min-h-11 items-center gap-2 text-sm hover:text-primary hover:underline';
function Links({
  title,
  items,
  official = false,
  account = false,
}: {
  title: string;
  items: Item[];
  official?: boolean;
  account?: boolean;
}) {
  return (
    <section
      className={`border-t border-line pt-4 ${account ? 'lg:hidden' : ''}`}
    >
      <h2 className='mb-2 text-base font-bold'>{title}</h2>
      <div className='grid grid-cols-2 gap-x-2 sm:gap-x-4 lg:flex lg:flex-wrap lg:gap-x-6'>
        {items.map(([label, href, Icon]) => (
          <Link key={href} className={row} href={href}>
            <Icon
              aria-hidden
              strokeWidth={1.8}
              className='size-4 shrink-0 text-primary'
            />
            <span>
              {label}
              {href === '/updates' && (
                <>
                  {' '}
                  <UpdatesCount />
                </>
              )}
            </span>
          </Link>
        ))}
        {account && <LogoutButton />}
        {official && (
          <CtaLink
            prefetch={false}
            href={'/' + OFFICIAL_USERNAME}
            location='gnb_official_library'
            className={row}
          >
            <OfficialShelfIcon
              strokeWidth={1.8}
              aria-hidden
              className='size-4 shrink-0 text-primary'
            />
            {PUBLIC_SHELF_LABEL}
          </CtaLink>
        )}
      </div>
    </section>
  );
}
export default async function Discover() {
  const [user, stories] = await Promise.all([
    getCurrentUser(),
    getPublishedStories().catch(() => []),
  ]);
  const { articles, map } = readingPicks(stories);
  const shell = user ? await getShellUser(user) : null;
  const reading: [...Item, string][] = [
    ['인물관계도', '/blog?view=maps', Network, '소설 속 인물 한눈에'],
    ['책 달력', '/book-calendar', CalendarRange, '전시와 도서전 일정'],
  ];
  const account: Item[] = shell
    ? getMyLibraryLinks(shell.username)
        .filter((item) => item.key !== 'library')
        .map(({ label, href, key }) => [
          label,
          href,
          icons[key as keyof typeof icons],
        ])
    : [];
  const settings: Item[] = [['설정', '/settings', Settings]];
  const together: Item[] = user
    ? [
        ['라운지', '/feed', UsersRound],
        ['리더 찾기', '/search', UserSearch],
      ]
    : [];
  return (
    <div className='page-width max-sm:px-[min(6.25vw,24px)] py-6 text-text-strong lg:py-10'>
      <h1 className='mb-4 text-2xl font-bold'>둘러보기</h1>
      {shell && (
        <section
          aria-labelledby='my-reading'
          className='mb-6 rounded-2xl border border-line bg-primary/5 px-4 pb-2 pt-4 lg:hidden'
        >
          <h2 id='my-reading' className='mb-2'>
            <ProfileLink
              username={shell.username}
              className='flex min-h-11 items-center gap-3 rounded-lg focus-visible:outline-primary'
            >
              <Avatar className='size-10 shrink-0' aria-hidden='true'>
                <AvatarImage src={shell.photoUrl || undefined} alt='' />
                <AvatarFallback className='bg-primary/10 font-semibold text-primary'>
                  {nameInitials(shell.displayName)}
                </AvatarFallback>
              </Avatar>
              <span className='min-w-0 flex-1'>
                <span className='block text-xs font-medium text-text-subtle'>
                  나의 독서
                </span>
                <span className='block truncate font-bold'>
                  {shell.displayName}
                </span>
              </span>
              {shell.username && (
                <span className='flex shrink-0 items-center gap-1 text-sm font-semibold text-primary'>
                  내 서재
                  <ChevronRight aria-hidden className='size-4' />
                </span>
              )}
            </ProfileLink>
          </h2>
          <div>
            {account.map(([label, href, Icon]) => (
              <Link
                key={href}
                href={href}
                className='flex min-h-11 items-center gap-3 py-2 text-sm font-medium hover:text-primary focus-visible:outline-primary'
              >
                <Icon
                  aria-hidden
                  strokeWidth={1.8}
                  className='size-5 shrink-0 text-primary'
                />
                {label}
                <ChevronRight
                  aria-hidden
                  className='ml-auto size-4 shrink-0 text-text-subtle'
                />
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className='min-w-0'>
        <h2 className='text-lg'>
          <Link
            href='/blog'
            className='flex min-h-11 items-center justify-between font-bold hover:text-primary'
          >
            책 이야기
            <span className='inline-flex items-center gap-1 text-sm font-medium text-primary'>
              전체 보기
              <ChevronRight aria-hidden className='size-4' />
            </span>
          </Link>
        </h2>
        {articles.length > 0 && (
          <ul className='mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
            {articles.map((article) => (
              <li key={article.href}>
                <Link
                  href={article.href}
                  className={card + ' flex h-full items-stretch lg:flex-col'}
                >
                  <div className='relative min-h-20 w-[32%] shrink-0 border-r border-line-soft bg-sunken lg:aspect-[1200/630] lg:w-full lg:border-r-0 lg:border-b'>
                    {article.image ? (
                      <StoryPreviewImage
                        {...article.image}
                        alt=''
                        sizes='(min-width:1024px) 25vw, (min-width:640px) 16vw, 28vw'
                        className='absolute inset-0 size-full object-cover'
                        style={{ objectPosition: article.position }}
                      />
                    ) : (
                      <BookMessageIcon
                        aria-hidden
                        className='absolute inset-0 m-auto size-6 text-primary'
                      />
                    )}
                  </div>
                  <span className='flex flex-1 items-center justify-between gap-2 p-3 text-sm font-semibold sm:p-4 lg:text-base'>
                    <span className='line-clamp-3 text-balance break-keep wrap-anywhere'>
                      {article.title}
                    </span>
                    <CardArrow />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className='mt-4 grid min-w-0 gap-3 sm:grid-cols-2'>
        {reading.map(([label, href, Icon, description]) => {
          const pick =
            href === '/book-calendar'
              ? {
                  image: {
                    src: '/discover/book-calendar.webp',
                    width: 640,
                    height: 336,
                  },
                  title: description,
                  href,
                }
              : map;
          const image = pick?.image;
          return (
            <div
              key={href}
              className='relative flex min-w-0 items-center gap-3 rounded-xl border border-line p-2 hover:bg-sunken'
            >
              {image ? (
                <StoryPreviewImage
                  src={image.src}
                  width={image.width}
                  height={image.height}
                  alt=''
                  sizes='(min-width:1024px) 124px, 88px'
                  className='aspect-[1200/630] w-[88px] shrink-0 rounded-lg border border-line object-contain lg:w-[124px]'
                />
              ) : (
                <Icon aria-hidden className='size-6 shrink-0 text-primary' />
              )}
              <div className='min-w-0 flex-1 pr-1'>
                {pick && pick.href !== href ? (
                  <Link
                    href={href}
                    className='relative z-10 inline-flex min-h-6 items-center gap-1 text-xs font-semibold text-primary hover:underline'
                  >
                    {label}
                    <ChevronRight aria-hidden className='size-3' />
                  </Link>
                ) : (
                  <span className='block text-xs font-semibold text-primary'>
                    {label}
                  </span>
                )}
                <Link
                  href={pick?.href ?? href}
                  className='block text-sm font-semibold leading-snug after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-primary lg:text-base'
                >
                  <span className='line-clamp-2 break-keep wrap-anywhere'>
                    {pick?.href !== href && pick ? null : (
                      <span className='sr-only'>{label} </span>
                    )}
                    {pick?.title ?? description}
                  </span>
                </Link>
              </div>
            </div>
          );
        })}
      </div>
      <h2 className='mb-3 mt-6 text-lg font-bold'>직접 해보기</h2>
      <div className='grid grid-cols-2 gap-3 lg:grid-cols-5'>
        {play.map(([label, href, art, desc]) => {
          const typing = href.startsWith('/typing/');
          const Entry = href === '/sentence' ? 'a' : Link;
          return (
            <Entry
              key={href}
              href={href}
              className={
                'group min-w-0 overflow-hidden rounded-xl border border-line bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary' +
                (typing
                  ? ' flex flex-col'
                  : ' col-span-2 flex lg:col-span-1 lg:flex-col')
              }
            >
              <div
                className={
                  'overflow-hidden border-line-soft ' +
                  (typing
                    ? 'aspect-[5/2] border-b'
                    : 'relative min-h-16 w-[32%] shrink-0 border-r lg:min-h-0 lg:aspect-[5/2] lg:w-full lg:border-r-0 lg:border-b')
                }
              >
                <Image
                  src={'/discover/' + art + '.webp'}
                  alt=''
                  width={900}
                  height={473}
                  unoptimized
                  className={
                    typing
                      ? 'block aspect-[5/2] w-full object-cover object-top'
                      : 'absolute inset-0 h-[125%] w-full object-cover object-top'
                  }
                />
              </div>
              <div className='flex flex-1 items-center justify-between gap-1 px-2.5 py-3 text-sm font-semibold sm:px-4 sm:text-base'>
                <span className='break-keep'>
                  {typing ? (
                    <>
                      <span className='block text-xs text-primary'>
                        {label}
                      </span>
                      {desc}
                      <span className='sr-only'> 필사하기</span>
                    </>
                  ) : (
                    <>
                      {label}
                      <span className='sr-only'> {desc}</span>
                    </>
                  )}
                </span>
                <ChevronRight
                  aria-hidden
                  className='size-4 shrink-0 text-primary'
                />
              </div>
            </Entry>
          );
        })}
      </div>
      <div className='mt-7 grid gap-5 lg:grid-cols-2'>
        <Links title='함께 읽기' items={together} official />
        <Links title='서비스' items={services} />
        {shell && <Links title='계정' items={settings} account />}
      </div>
    </div>
  );
}
