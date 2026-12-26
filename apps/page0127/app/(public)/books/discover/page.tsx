import {
  Archive,
  Award,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  House,
  Info,
  Keyboard,
  LibraryBig,
  ListChecks,
  Mail,
  Megaphone,
  Network,
  Quote,
  Settings,
  Sparkles,
  UserSearch,
  UsersRound,
} from 'lucide-react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { BingoIcon } from '@/shared/ui/BingoIcon';
import { BookMessageIcon, OfficialShelfIcon } from '@/shared/ui/BookMenuIcons';
import { IntentPrefetchLink as Link } from '@/shared/ui/IntentPrefetchLink';

import { getMyLibraryLinks } from '@/entities/profile/model/myLibraryLinks';
import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';

import { orderedTypingCards } from '@/features/typing/model/typingCards';

import { getShellUser } from '@/widgets/AppShell';

import { LogoutButton, UpdatesCount } from './AccountActions';
import { TypingBanner } from './TypingDiscovery';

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
  room: House,
};
type Item = [string, string, LucideIcon];
const services: Item[] = [
  ['공지·업데이트', '/updates', Megaphone],
  ['서비스 소개', '/about', Info],
  ['문의', '/contact', Mail],
];
const play: [...Item, string][] = [
  ['온라인 필사', '/typing/little-prince', Keyboard, '어린 왕자 필사하기'],
  ['오늘의 문장', '/sentence', Quote, '한 문장 뽑기'],
  [
    '독서 성향 테스트',
    '/taste-test?from=toc',
    ListChecks,
    '나의 독서 유형 찾기',
  ],
  ['독서인 빙고', '/book-bingo?from=toc', BingoIcon, '독서 습관 체크하기'],
];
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
  const user = await getCurrentUser();
  const shell = user ? await getShellUser(user) : null;
  const reading: [...Item, string][] = [
    ['책 이야기', '/blog', BookMessageIcon, '전시 후기와 독후감'],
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
  const works = orderedTypingCards(new Date());
  const together: Item[] = user
    ? [
        ['라운지', '/feed', UsersRound],
        ['리더 찾기', '/search', UserSearch],
      ]
    : [];
  return (
    <div className='page-width max-sm:px-[min(6.25vw,24px)] py-6 text-text-strong lg:py-10'>
      <div className='mb-4 flex flex-wrap items-center justify-between'>
        <h1 className='text-2xl font-bold'>둘러보기</h1>
        <Link className={row} href='/books/all'>
          <LibraryBig
            strokeWidth={1.8}
            aria-hidden
            className='size-4 text-primary'
          />
          전체 도서
          <ChevronRight aria-hidden className='size-4' />
        </Link>
      </div>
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
      <h2 className='mb-3 text-lg font-bold'>추천과 읽을거리</h2>
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_1fr] lg:gap-8'>
        <TypingBanner works={works} />
        <div className='grid min-w-0 grid-cols-3 gap-2 lg:grid-cols-1'>
          {reading.map(([label, href, Icon, description]) => (
            <Link
              key={href}
              href={href}
              className='flex min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-line py-4 text-center hover:bg-sunken lg:flex-row lg:justify-start lg:gap-4 lg:border-0 lg:px-3 lg:text-left'
            >
              <Icon
                aria-hidden
                strokeWidth={1.8}
                className='size-6 shrink-0 text-primary'
              />
              <span className='min-w-0 text-sm font-bold lg:text-base'>
                {label}
                <span className='hidden truncate text-sm font-normal text-text-subtle lg:block'>
                  {description}
                </span>
              </span>
              <ChevronRight
                aria-hidden
                className='ml-auto hidden size-4 shrink-0 lg:block'
              />
            </Link>
          ))}
        </div>
      </div>
      <h2 className='mb-3 mt-6 text-lg font-bold'>직접 해보기</h2>
      <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        {play.map(([label, href, Icon, desc]) => {
          const Entry = href === '/sentence' ? 'a' : Link;
          return (
            <Entry
              key={href}
              href={href}
              className='rounded-xl border border-line p-3 hover:bg-sunken sm:p-5'
            >
              <Icon
                aria-hidden
                strokeWidth={1.8}
                className='mb-3 size-6 text-primary'
              />
              <span className='block text-sm font-bold sm:text-base'>
                {label}
              </span>
              <span className='mt-1 block text-xs text-text-subtle sm:text-sm'>
                {desc}
              </span>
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
