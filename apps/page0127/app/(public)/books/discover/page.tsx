import {
  Award,
  Bell,
  CalendarDays,
  CalendarHeart,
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
  Search,
  Settings,
  Sparkles,
  UsersRound,
} from 'lucide-react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { BingoIcon } from '@/shared/ui/BingoIcon';
import {
  BookMessageIcon,
  MyShelfIcon,
  OfficialShelfIcon,
} from '@/shared/ui/BookMenuIcons';
import { IntentPrefetchLink as Link } from '@/shared/ui/IntentPrefetchLink';

import { getMyLibraryLinks } from '@/entities/profile/model/myLibraryLinks';
import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';

import { orderedTypingCards } from '@/features/typing/model/typingCards';

import { getShellUser } from '@/widgets/AppShell';

import { LogoutButton, UpdatesCount } from './AccountActions';
import { TypingBanner, TypingPicker } from './TypingDiscovery';

import type { LucideIcon } from 'lucide-react';

export const metadata = {
  title: '둘러보기 | page0127.',
  description:
    '책 이야기와 전시, 온라인 필사, 독서인 빙고와 공식 서재를 둘러보세요.',
  alternates: { canonical: '/books/discover' },
};

const icons = {
  library: MyShelfIcon,
  quotes: Quote,
  recap: CalendarDays,
  badges: Award,
  taste: Sparkles,
};
type Item = [string, string, LucideIcon];
const services: Item[] = [
  ['공지·업데이트', '/updates', Megaphone],
  ['서비스 소개', '/about', Info],
  ['문의', '/contact', Mail],
];
const play: [...Item, string][] = [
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
    <section className='border-t border-line pt-4'>
      <h2 className='mb-2 text-base font-bold'>{title}</h2>
      <div className='grid grid-cols-2 gap-x-2 sm:gap-x-4 lg:grid-cols-1 xl:grid-cols-2'>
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
    ['책 달력', '/book-calendar', CalendarHeart, '전시와 도서전 일정'],
  ];
  const account: Item[] = shell
    ? getMyLibraryLinks(shell.username).map(({ label, href, key }) => [
        label,
        href,
        icons[key],
      ])
    : [];
  if (shell)
    account.push(
      ['자라는 서재', '/library/room', House],
      ['알림', '/notifications', Bell],
      ['설정', '/settings', Settings]
    );
  const works = orderedTypingCards(new Date());
  const together: Item[] = user
    ? [
        ['라운지', '/feed', UsersRound],
        ['리더 찾기', '/search', Search],
      ]
    : [];
  return (
    <div className='page-width py-6 text-text-strong lg:py-10'>
      <div className='mb-4 flex items-center justify-between'>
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
      <div className='grid gap-4 lg:grid-cols-[1.45fr_1fr] lg:gap-8'>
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
        <TypingPicker works={works}>
          <Keyboard
            aria-hidden
            strokeWidth={1.8}
            className='mb-3 size-6 text-primary'
          />
          <span className='block text-sm font-bold sm:text-base'>
            온라인 필사
          </span>
          <span className='mt-1 block text-xs text-text-subtle sm:text-sm'>
            작품 선택하기
          </span>
        </TypingPicker>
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
      <div className='mt-7 grid gap-5 lg:grid-cols-2 has-[section:nth-child(3)]:lg:grid-cols-3'>
        {shell && <Links title='나의 독서' items={account} account />}
        <Links title='함께 읽기' items={together} official />
        <Links title='서비스' items={services} />
      </div>
    </div>
  );
}
