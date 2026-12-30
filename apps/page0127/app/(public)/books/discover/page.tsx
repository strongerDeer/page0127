import { Avatar, AvatarFallback, AvatarImage } from '@repo/ui';
import {
  Archive,
  Award,
  CalendarDays,
  ChevronRight,
  Info,
  Mail,
  Megaphone,
  Settings,
  Sparkles,
  UserSearch,
  UsersRound,
} from 'lucide-react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { toKstDateKey } from '@/shared/lib/date';
import {
  BookMessageIcon,
  GrowingShelfIcon,
  OfficialShelfIcon,
} from '@/shared/ui/BookMenuIcons';
import { CardArrow } from '@/shared/ui/CardArrow';
import { IntentPrefetchLink as Link } from '@/shared/ui/IntentPrefetchLink';

import {
  BOOK_EVENT_KIND_LABEL,
  calendarEntryId,
  shortDate,
  TICKET_ENTRY_LABEL,
  upcomingPicks,
} from '@/entities/book-calendar';
import { getPublishedBookEvents } from '@/entities/book-calendar/server';
import { nameInitials } from '@/entities/profile/model/displayName';
import { getMyLibraryLinks } from '@/entities/profile/model/myLibraryLinks';
import {
  OFFICIAL_USERNAME,
  PUBLIC_SHELF_LABEL,
} from '@/entities/profile/model/officialLibrary';
import { ProfileLink } from '@/entities/profile/ui/ProfileLink';
import { momentsTitle } from '@/entities/reader-bingo/moments';
import { getPublishedStories } from '@/entities/story/server';
import { StoryPreviewImage } from '@/entities/story/ui/StoryPreviewImage';

import { BookEventTag } from '@/features/book-calendar';

import { DiscoverServiceLinks, getShellUser } from '@/widgets/AppShell';

import { LogoutButton, UpdatesCount } from './AccountActions';
import { readingPicks } from './readingPicks';

import type { LucideIcon } from 'lucide-react';

export const metadata = {
  title: '둘러보기 | page0127.',
  description:
    '책 이야기와 전시, 온라인 필사, ' +
    momentsTitle +
    '와 공개 서재를 둘러보세요.',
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
    '어린 왕자',
    '/typing/little-prince',
    'little-prince',
    '온라인 필사 · 전 27장',
  ],
  [
    '크리스마스 캐럴',
    '/typing/christmas-carol',
    'christmas-carol',
    '온라인 필사 · 한글·영어',
  ],
  ['오늘의 문장', '/sentence', 'sentence', '독서운과 한 줄 뽑기'],
  [
    '독서 성향 테스트',
    '/taste-test?from=toc',
    'taste-test',
    '12문항으로 찾는 취향',
  ],
  [momentsTitle, '/book-bingo?from=toc', 'book-bingo', '나와 닮은 습관 찾기'],
] as const;
const card =
  'group min-w-0 overflow-hidden rounded-2xl border border-line bg-card transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const row =
  'flex min-h-11 items-center gap-2 text-sm hover:text-primary hover:underline';
function Links({
  title,
  items,
  official = false,
  children,
  account = false,
}: {
  title: string;
  items: Item[];
  official?: boolean;
  children?: React.ReactNode;
  account?: boolean;
}) {
  return (
    <section className={account ? 'lg:hidden' : undefined}>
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
      {children}
    </section>
  );
}
export default async function Discover() {
  const [user, stories, events] = await Promise.all([
    getCurrentUser(),
    getPublishedStories().catch(() => []),
    getPublishedBookEvents(),
  ]);
  const articles = readingPicks(stories);
  const upcoming = upcomingPicks(events, toKstDateKey(new Date()));
  const shell = user ? await getShellUser(user) : null;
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
    <div
      data-discover
      className='page-width max-sm:px-[min(6.25vw,24px)] pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] text-text-strong lg:py-10'
    >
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
          <div className='ml-5 grid grid-cols-2'>
            {account.map(([label, href, Icon]) => (
              <Link
                key={href}
                href={href}
                className='relative flex min-h-11 items-center gap-1.5 py-2 pl-2 text-sm font-medium break-keep before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-line nth-[-n+2]:before:top-2 nth-last-[-n+2]:before:bottom-2 last:odd:col-span-2 hover:text-primary focus-visible:outline-primary'
              >
                <Icon
                  aria-hidden
                  strokeWidth={1.8}
                  className='size-4 shrink-0 text-primary'
                />
                {label}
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
          <ul className='mt-2 grid gap-3 sm:grid-cols-3 lg:grid-cols-4'>
            {articles.map((article) => (
              <li key={article.href} className='max-lg:nth-[n+4]:hidden'>
                <Link
                  href={article.href}
                  className={card + ' flex h-full items-stretch sm:flex-col'}
                >
                  <div className='relative min-h-20 w-[32%] shrink-0 border-r border-line-soft bg-sunken sm:aspect-[1200/630] sm:w-full sm:border-r-0 sm:border-b'>
                    {article.image ? (
                      <StoryPreviewImage
                        {...article.image}
                        alt=''
                        sizes='(min-width:1024px) 25vw, (min-width:640px) 33vw, 28vw'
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
      <section className='relative mt-6' aria-labelledby='upcoming'>
        <h2 id='upcoming' className='text-lg'>
          <Link
            href='/book-calendar'
            className='flex min-h-11 items-center justify-between font-bold after:absolute after:inset-0 hover:text-primary'
          >
            <span>
              책 달력
              <span className='ml-3 hidden text-sm font-normal text-text-subtle sm:inline'>
                다가오는 도서전·전시·기념일
              </span>
            </span>
            <span className='inline-flex items-center gap-1 text-sm font-medium text-primary'>
              전체 보기
              <ChevronRight aria-hidden className='size-4' />
            </span>
          </Link>
        </h2>
        <div className='mt-2 overflow-hidden rounded-2xl border border-line bg-card sm:flex sm:items-center'>
          <div className='flex items-center gap-3 px-3 pt-3 sm:w-[32%] sm:max-w-[280px] sm:shrink-0 sm:self-stretch sm:border-r sm:border-line-soft sm:p-0'>
            <StoryPreviewImage
              src='/images/discover/book-calendar.webp'
              width={640}
              height={336}
              alt=''
              className='h-auto w-24 rounded-lg border border-line-soft sm:w-full sm:rounded-none sm:border-0'
            />
            <span className='text-sm font-semibold break-keep sm:hidden'>
              다가오는 도서전·전시·기념일
            </span>
          </div>
          {upcoming.length ? (
            <ul className='min-w-0 flex-1 px-3 sm:px-5'>
              {upcoming.map((entry) => (
                <li key={entry.row.id}>
                  <Link
                    href={'/book-calendar#' + calendarEntryId(entry)}
                    className='relative flex min-h-12 items-center gap-2 py-2 text-sm hover:text-primary sm:gap-4'
                  >
                    <time
                      dateTime={entry.date}
                      className='w-11 shrink-0 font-bold tabular-nums text-primary'
                    >
                      {shortDate(entry.date)}
                    </time>
                    <span className='flex min-w-0 flex-1 items-start'>
                      <span className='shrink-0 min-w-[4.25rem]'>
                        <BookEventTag
                          kind={entry.row.kind}
                          label={BOOK_EVENT_KIND_LABEL[entry.row.kind]}
                        />
                      </span>
                      <span className='min-w-0 font-medium'>
                        <span
                          className='block truncate'
                          title={entry.row.title}
                        >
                          {entry.row.title}
                        </span>
                        {entry.type !== 'period' && (
                          <span className='block text-xs text-text-subtle'>
                            {TICKET_ENTRY_LABEL[entry.type]}
                          </span>
                        )}
                      </span>
                    </span>
                    <ChevronRight
                      aria-hidden
                      className='size-4 shrink-0 text-text-subtle'
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className='p-4 text-sm text-text-subtle'>
              아직 등록된 새 일정이 없어요.
            </p>
          )}
        </div>
      </section>
      <h2 className='mb-3 mt-6 text-lg font-bold'>직접 해보기</h2>
      <div className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5'>
        {play.map(([label, href, art, desc]) => {
          const Entry = href === '/sentence' ? 'a' : Link;
          return (
            <Entry key={href} href={href} className={card + ' flex flex-col'}>
              <StoryPreviewImage
                src={'/images/discover/' + art + '.webp'}
                alt=''
                width={900}
                height={473}
                className='block h-auto w-full border-b border-line-soft'
              />
              <span className='flex flex-1 flex-col justify-end gap-1 p-3 break-keep wrap-anywhere sm:p-4'>
                <span className='text-xs font-medium text-text-subtle'>
                  {desc}
                </span>
                <strong className='text-sm font-bold sm:text-base'>
                  {label}
                </strong>
              </span>
            </Entry>
          );
        })}
      </div>
      <div className='mt-7 grid gap-5 lg:grid-cols-2'>
        <Links title='함께 읽기' items={together} official />
        <Links title='서비스' items={services}>
          <DiscoverServiceLinks />
        </Links>
        {shell && <Links title='계정' items={settings} account />}
      </div>
    </div>
  );
}
