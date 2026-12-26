import Image from 'next/image';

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
import { IntentPrefetchLink as Link } from '@/shared/ui/IntentPrefetchLink';

import { getMyLibraryLinks } from '@/entities/profile/model/myLibraryLinks';
import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';
import { getPublishedStories } from '@/entities/story/server';
import { StoryPreviewImage } from '@/entities/story/ui/StoryPreviewImage';

import { getShellUser } from '@/widgets/AppShell';

import { LogoutButton, UpdatesCount } from './AccountActions';
import { readingPicks } from './readingPicks';

import type { LucideIcon } from 'lucide-react';

export const metadata = {
  title: '둘러보기 | page0127.',
  description:
    '책 이야기와 전시, 온라인 필사, 독서인 빙고와 공식 서재를 둘러보세요.',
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
  [
    '온라인 필사',
    '/typing/little-prince',
    'little-prince',
    '어린 왕자 필사하기',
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
            공식 서재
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
          className='mb-6 rounded-2xl bg-primary/5 px-4 pb-2 pt-4 lg:hidden'
        >
          <h2 id='my-reading' className='mb-2 text-lg font-bold'>
            나의 독서
          </h2>
          <div className='divide-y divide-primary/10'>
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
          <ul className='divide-y divide-line lg:grid lg:grid-cols-3 lg:gap-4 lg:divide-y-0'>
            {articles.map((article) => (
              <li key={article.href}>
                <Link
                  href={article.href}
                  className='flex min-h-14 items-center gap-3 py-2 font-semibold hover:text-primary lg:flex-col lg:items-start'
                >
                  {article.image ? (
                    <StoryPreviewImage
                      {...article.image}
                      alt=''
                      sizes='(min-width:1024px) 33vw, 112px'
                      className='w-24 shrink-0 aspect-[1200/630] rounded-lg object-cover sm:w-28 lg:w-full lg:border lg:border-line'
                      style={{ objectPosition: article.position }}
                    />
                  ) : (
                    <span className='grid w-24 shrink-0 aspect-[1200/630] place-items-center rounded-lg bg-sunken sm:w-28 lg:w-full'>
                      <BookMessageIcon
                        aria-hidden
                        className='size-6 text-primary'
                      />
                    </span>
                  )}
                  <span className='line-clamp-2 break-keep text-sm wrap-anywhere sm:text-base'>
                    {article.title}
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
      <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        {play.map(([label, href, art, desc]) => {
          const Entry = href === '/sentence' ? 'a' : Link;
          return (
            <Entry
              key={href}
              href={href}
              className='group min-w-0 overflow-hidden rounded-xl border border-line bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary'
            >
              <div className='aspect-[5/2] overflow-hidden'>
                <Image
                  src={'/discover/' + art + '.webp'}
                  alt=''
                  width={900}
                  height={473}
                  unoptimized
                  className='block h-auto w-full'
                />
              </div>
              <div className='border-t border-line px-3 py-3 sm:px-4'>
                <span className='flex items-center justify-between gap-1 text-sm font-bold sm:text-base'>
                  {label}
                  <ChevronRight
                    aria-hidden
                    className='size-4 shrink-0 text-primary'
                  />
                </span>
                <span className='sr-only'>{desc}</span>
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
