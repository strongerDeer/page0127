import { useCallback, useState } from 'react';

import dynamic from 'next/dynamic';
import Link from 'next/link';

import {
  CoverImage,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@repo/ui';
import {
  BookOpen,
  BookPlus,
  ChevronDown,
  Download,
  Film,
  LibraryBig,
  MessageSquare,
  PanelRightOpen,
  Play,
  Settings,
  Sparkles,
  Target,
  UserRoundCheck,
  UsersRound,
} from 'lucide-react';

import { RenderWhenNear } from '@/shared/ui/RenderWhenNear';

import { ReadingJourneyCard } from '@/features/stats/ui/ReadingJourneyCard';

import { RoomSelect } from './RoomSelect';

import type { RoomReadingData } from '../model/roomReadingData';
import type { ShareCardInfo } from '../model/shareCard';
import type { ShelfBook } from '../model/shelfLayout';
import type { MouseEventHandler, ReactNode } from 'react';

const ReadingStatisticsPlaceholder = () => (
  <div aria-hidden='true' className='h-40 rounded-lg bg-sunken/70' />
);

const RoomReadingStatistics = dynamic(
  () =>
    import('./RoomReadingStatistics').then(
      (module) => module.RoomReadingStatistics
    ),
  { ssr: false, loading: ReadingStatisticsPlaceholder }
);

const action =
  'inline-flex min-h-10 items-center justify-center rounded-full border border-line bg-card px-4 text-sm font-medium text-text-strong hover:bg-sunken disabled:opacity-50';

const guestbookAction =
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90';

const GuestbookButton = ({
  onClick,
  primary,
  label,
  unreadCount = 0,
}: {
  onClick: () => void;
  primary?: boolean;
  label: string;
  unreadCount?: number;
}) => (
  <button
    type='button'
    aria-haspopup='dialog'
    className={`${primary || unreadCount > 0 ? guestbookAction : action} gap-1.5`}
    onClick={onClick}
  >
    <MessageSquare size={15} aria-hidden='true' />
    {unreadCount > 0 ? '새 방명록' : label}
    {unreadCount > 0 && (
      <span className='rounded-full bg-white/20 px-1.5 text-xs tabular-nums'>
        {unreadCount}
      </span>
    )}
  </button>
);

const widgetGlass =
  'border border-white/45 border-t-white/85 border-l-white/70 bg-[#eff5ff]/95 bg-[radial-gradient(ellipse_at_top_left,#ffffff5c_0%,transparent_60%),linear-gradient(145deg,#ffffff20,transparent_55%,#d9e8ff35)] text-text-strong shadow-[0_14px_34px_-12px_#18263f66,inset_0_1px_0_#ffffff7a,inset_0_-1px_0_#ffffff33] backdrop-blur-[22px] backdrop-saturate-150 supports-[backdrop-filter:blur(1px)]:bg-[#eff5ff]/52 [--text-strong:#142a4c] [--text-subtle:#334967] dark:border-white/18 dark:border-t-white/40 dark:border-l-white/30 dark:bg-[#152641]/95 dark:bg-[radial-gradient(ellipse_at_top_left,#e0edff24_0%,transparent_60%)] dark:supports-[backdrop-filter:blur(1px)]:bg-[#152641]/67 dark:[--text-strong:#f4f8ff] dark:[--text-subtle:#d0def4]';

export const RoomBookCover = ({ book }: { book: ShelfBook }) => (
  <span className='flex h-[74px] w-[52px] shrink-0 items-center justify-center'>
    <CoverImage
      src={book.detail?.cover}
      fallbackSrc={book.detail?.coverFallback}
      alt=''
      width={52}
      height={74}
      small
      className='h-auto max-h-full w-auto max-w-full rounded-sm object-contain outline-1 -outline-offset-1 outline-line'
      fallback={
        <span
          aria-hidden='true'
          className='grid size-full place-items-center rounded-sm border-l-4 border-l-black/15 px-1 text-center text-[9px] leading-tight text-[#172036]'
          style={{ backgroundColor: book.color }}
        >
          <span className='line-clamp-4 wrap-anywhere'>{book.title}</span>
        </span>
      }
    />
  </span>
);

export type LibraryRoomIdentity = {
  title: string | null;
  headline: string | null;
  topics: string[];
  test: string | null;
  followers: number | null;
  following: number | null;
  analysis: { date: string; href: string | null } | null;
  goal: number | null;
};

const RoomProfileAvatar = ({
  name,
  photo,
}: {
  name: string;
  photo: string | null;
}) =>
  photo ? (
    // eslint-disable-next-line @next/next/no-img-element -- existing profile photo URL
    <img
      src={photo}
      alt=''
      className='size-9 shrink-0 rounded-full border border-line object-cover'
    />
  ) : (
    <span
      aria-hidden='true'
      className='grid size-9 shrink-0 place-items-center rounded-full bg-accent font-serif text-text-strong'
    >
      {Array.from(name)[0]}
    </span>
  );

type RoomProfileDetailsProps = {
  name: string;
  username: string | null;
  bio: string | null;
  photo: string | null;
  identity: LibraryRoomIdentity | null;
  card: ShareCardInfo;
  readingCount: number;
  visitor: boolean;
};

export const LibraryRoomWidget = ({
  hideOnDesktop,
  compact,
  starterProgress,
  onOpen,
  onGuestbook,
  unreadGuestbookCount,
  readingData,
  ...profile
}: RoomProfileDetailsProps & {
  hideOnDesktop: boolean;
  compact: boolean;
  starterProgress?: ReactNode;
  onOpen: MouseEventHandler<HTMLButtonElement>;
  onGuestbook?: () => void;
  unreadGuestbookCount?: number;
  readingData: RoomReadingData | null;
}) => (
  <aside
    aria-label='서재 요약'
    className={`absolute right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 grid max-h-[65svh] w-fit max-w-[calc(100%-1.5rem)] gap-3 overflow-y-auto rounded-2xl p-2.5 text-left sm:right-5 sm:bottom-[max(1.25rem,env(safe-area-inset-bottom))] ${compact ? '' : 'lg:w-[390px] lg:p-4'} ${widgetGlass} ${hideOnDesktop ? 'min-[1024px]:hidden' : ''}`}
  >
    {compact ? (
      <button
        type='button'
        aria-label='독서 기록 펼치기'
        onClick={onOpen}
        className='flex min-w-0 items-center gap-2.5 rounded-lg text-left text-text-strong'
      >
        <RoomProfileAvatar name={profile.name} photo={profile.photo} />
        <span className='min-w-0'>
          <span className='block max-w-52 truncate text-sm font-semibold'>
            {profile.name}님의 서재
          </span>
          <span className='block text-xs tabular-nums text-text-subtle'>
            완독 {profile.card.totalCount}권
          </span>
        </span>
        <PanelRightOpen
          className='size-4 shrink-0 text-primary'
          aria-hidden='true'
        />
      </button>
    ) : (
      <RoomProfileDetails {...profile} onExpand={onOpen} />
    )}
    {starterProgress}
    {onGuestbook && (
      <GuestbookButton
        onClick={onGuestbook}
        label={profile.visitor ? '방명록 남기기' : '방명록'}
        primary={profile.visitor}
        unreadCount={unreadGuestbookCount}
      />
    )}
    {!compact && readingData && (
      <div className='hidden space-y-2.5 lg:block'>
        <h3 className='text-sm font-semibold'>지금까지의 기록</h3>
        {readingData.scope === 'public' && (
          <p className='text-xs text-text-subtle'>
            상세 통계는 공개한 책 기준이에요.
          </p>
        )}
        <ReadingJourneyCard
          data={readingData.overall.journey}
          completedTotal={readingData.lifetimeCount}
          compact
          showIcons
        />
      </div>
    )}
  </aside>
);

const RoomProfileDetails = ({
  name,
  username,
  bio,
  photo,
  identity,
  card,
  readingCount,
  visitor,
  onExpand,
}: RoomProfileDetailsProps & {
  onExpand?: MouseEventHandler<HTMLButtonElement>;
}) => (
  <div
    className={
      onExpand
        ? 'space-y-2 sm:space-y-2.5 sm:border-b sm:border-line-soft sm:pb-3'
        : 'space-y-3.5 border-b border-line-soft pb-5'
    }
  >
    <div className='flex min-w-0 items-center gap-2.5'>
      <RoomProfileAvatar name={name} photo={photo} />
      <div className='min-w-0 flex-1'>
        <h3 className='text-base font-semibold wrap-anywhere'>
          {name}님의 서재
        </h3>
        {bio ? (
          <p
            className={`text-xs whitespace-pre-line wrap-anywhere text-text-subtle ${onExpand ? 'hidden sm:block' : ''}`}
          >
            {bio}
          </p>
        ) : username && !onExpand ? (
          <Link
            href={`/${encodeURIComponent(username)}`}
            className='text-xs text-text-subtle underline-offset-2 hover:underline'
          >
            @{username}
          </Link>
        ) : null}
      </div>
      {onExpand && (
        <button
          type='button'
          aria-label='독서 기록 펼치기'
          title='독서 기록 펼치기'
          aria-expanded={false}
          onClick={onExpand}
          className='grid size-9 shrink-0 place-items-center rounded-full border border-white/65 bg-white/45 text-primary hover:bg-white/70 dark:border-white/25 dark:bg-white/10 dark:hover:bg-white/20'
        >
          <PanelRightOpen className='size-4' aria-hidden='true' />
        </button>
      )}
    </div>
    {onExpand && (
      <div className='flex flex-wrap gap-x-2 gap-y-0.5 pl-0.5 text-[11px] tabular-nums sm:hidden'>
        <span className='inline-flex items-center gap-1'>
          <BookOpen size={12} className='text-primary' aria-hidden='true' />
          완독 {card.totalCount}권
        </span>
        <span>
          올해 {card.yearCount}
          {identity?.goal ? `/${identity.goal}` : ''}권
        </span>
        {readingCount > 0 && <span>읽는 중 {readingCount}권</span>}
      </div>
    )}
    {identity?.title && (
      <div className={onExpand ? 'hidden sm:block' : undefined}>
        <p
          className={`flex items-start gap-1.5 leading-snug font-bold tracking-tight ${onExpand ? 'text-base' : 'text-lg'}`}
        >
          <Sparkles
            size={16}
            className='mt-0.5 shrink-0 text-primary'
            aria-hidden='true'
          />
          <span className='break-keep wrap-anywhere'>{identity.title}</span>
        </p>
        {identity.headline && (
          <p className='mt-1 text-sm text-text-subtle'>“{identity.headline}”</p>
        )}
      </div>
    )}
    {identity && (identity.topics.length > 0 || identity.test) && (
      <ul
        aria-label='독서 취향과 성향 테스트'
        className={`flex-wrap gap-1.5 text-xs ${onExpand ? 'hidden sm:flex' : 'flex'}`}
      >
        {identity.topics.map((topic) => (
          <li
            key={topic}
            className='rounded-full border border-line px-2 py-0.5 wrap-anywhere'
          >
            {topic.startsWith('#') ? topic : `#${topic}`}
          </li>
        ))}
        {identity.test && (
          <li className='rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 font-medium'>
            <span className='sr-only'>성향 테스트 · </span>
            {identity.test}
          </li>
        )}
      </ul>
    )}
    <dl
      className={`flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums ${onExpand ? 'hidden sm:flex' : 'flex'}`}
    >
      <div className='flex flex-row-reverse gap-1'>
        <dt>완독</dt>
        <dd className='flex items-center gap-1 font-semibold'>
          <BookOpen size={14} className='text-primary' aria-hidden='true' />
          {card.totalCount}권
        </dd>
      </div>
      {identity?.followers != null && (
        <div className='flex flex-row-reverse gap-1'>
          <dt>팔로워</dt>
          <dd className='flex items-center gap-1 font-semibold'>
            <UsersRound
              size={14}
              className='text-text-subtle'
              aria-hidden='true'
            />
            {identity.followers}
          </dd>
        </div>
      )}
      {identity?.following != null && (
        <div className='flex flex-row-reverse gap-1'>
          <dt>팔로잉</dt>
          <dd className='flex items-center gap-1 font-semibold'>
            <UserRoundCheck
              size={14}
              className='text-text-subtle'
              aria-hidden='true'
            />
            {identity.following}
          </dd>
        </div>
      )}
    </dl>
    <div
      className={`space-y-1.5 border-t border-line-soft pt-3 ${onExpand ? 'hidden sm:block' : ''}`}
    >
      <div className='flex flex-wrap items-center justify-between gap-x-2 text-xs'>
        <span className='flex items-center gap-1.5 font-semibold'>
          <Target size={14} className='text-primary' aria-hidden='true' />
          {identity?.goal ? `${card.year}년 독서 목표` : `${card.year}년 완독`}
        </span>
        <span className='tabular-nums'>
          {card.yearCount}권{identity?.goal ? ` / ${identity.goal}권` : ''} ·
          읽는 중 {readingCount}권
        </span>
      </div>
      {!!identity?.goal && (
        <progress
          aria-label={`${card.year}년 독서 목표 진행률`}
          className='block h-1.5 w-full overflow-hidden rounded-full appearance-none [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-primary/15 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary'
          max={identity.goal}
          value={Math.min(card.yearCount, identity.goal)}
        />
      )}
    </div>
    {!onExpand && (identity?.analysis || (!visitor && username)) && (
      <div className='flex flex-wrap items-center justify-between gap-x-2 rounded-lg border border-line bg-accent/40 px-3 py-2 text-xs'>
        <span className='flex items-center gap-1 font-semibold'>
          <Sparkles size={13} className='text-primary' aria-hidden='true' />
          AI 취향 분석
        </span>
        {identity?.analysis && (
          <span className='text-text-subtle'>
            {identity.analysis.date} 분석
          </span>
        )}
        {identity?.analysis?.href ? (
          <Link
            href={identity.analysis.href}
            className='font-semibold text-primary underline-offset-2 hover:underline'
          >
            결과 보기
          </Link>
        ) : !visitor && username && !identity?.analysis ? (
          <Link
            href={`/${encodeURIComponent(username)}`}
            className='font-semibold text-primary underline-offset-2 hover:underline'
          >
            분석하기
          </Link>
        ) : null}
      </div>
    )}
  </div>
);

type Props = {
  embedded?: boolean;
  name: string;
  username: string | null;
  bio: string | null;
  photo: string | null;
  identity: LibraryRoomIdentity | null;
  card: ShareCardInfo;
  reading: ShelfBook[];
  readingData: RoomReadingData | null;
  yearBooks: ShelfBook[];
  yearBook: ShelfBook | null;
  candidates: ShelfBook[];
  visitor: boolean;
  shelfLimit?: number;
  canAddBook: boolean;
  onSettings?: () => void;
  settingsLabel?: string;
  onOpenBook: (book: ShelfBook) => void;
  onPickYearBook: (id: string) => void;
  onPlayYear: () => void;
  onSaveCard: () => void;
  onSaveVideo: () => void;
  videoFailed: boolean;
  onGuestbook: () => void;
  canLeaveGuestbookNote: boolean;
  unreadGuestbookCount?: number;
  saving: boolean;
  saveFailed: boolean;
};

const RoomProfileMenu = ({
  canAddBook,
  visitor,
  username,
  card,
  onSettings,
  settingsLabel,
  onPlayYear,
  onSaveCard,
  onSaveVideo,
  videoFailed,
  onGuestbook,
  canLeaveGuestbookNote,
  unreadGuestbookCount,
  saving,
  saveFailed,
}: Pick<
  Props,
  | 'canAddBook'
  | 'visitor'
  | 'username'
  | 'card'
  | 'onSettings'
  | 'settingsLabel'
  | 'onPlayYear'
  | 'onSaveCard'
  | 'onSaveVideo'
  | 'videoFailed'
  | 'onGuestbook'
  | 'canLeaveGuestbookNote'
  | 'unreadGuestbookCount'
  | 'saving'
  | 'saveFailed'
>) => {
  const [menuContainer, setMenuContainer] = useState<HTMLElement | null>(null);
  const attachMenu = useCallback((button: HTMLButtonElement | null) => {
    if (button) setMenuContainer(button.closest('dialog'));
  }, []);
  const canManage = !visitor && Boolean(username);

  return (
    <div className='space-y-2 border-b border-line-soft pb-4'>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          ref={attachMenu}
          className={`${action} gap-2 px-3.5`}
        >
          서재 메뉴
          <ChevronDown size={15} className='ml-1' aria-hidden='true' />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align='start'
          sideOffset={6}
          collisionPadding={12}
          portalContainer={menuContainer}
          className='w-52 rounded-lg'
        >
          {canAddBook && (
            <DropdownMenuItem asChild className='min-h-10'>
              <Link href='/books/add?from=room'>
                <BookPlus aria-hidden='true' />책 추가
              </Link>
            </DropdownMenuItem>
          )}
          {onSettings && (
            <DropdownMenuItem onSelect={onSettings} className='min-h-10'>
              <Sparkles aria-hidden='true' />
              {settingsLabel ?? '미리보기 설정'}
            </DropdownMenuItem>
          )}
          {username && (
            <DropdownMenuItem onSelect={onGuestbook} className='min-h-10'>
              <MessageSquare aria-hidden='true' />
              {unreadGuestbookCount
                ? `새 방명록 (${unreadGuestbookCount})`
                : canLeaveGuestbookNote
                  ? '방명록 남기기'
                  : '방명록'}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            disabled={card.yearCount === 0}
            onSelect={onPlayYear}
            className='min-h-10'
          >
            <Play aria-hidden='true' />
            {card.year}년 돌려보기
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={saving}
            onSelect={onSaveCard}
            className='min-h-10'
          >
            <Download aria-hidden='true' />
            공유 카드 저장
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={card.yearCount === 0}
            onSelect={onSaveVideo}
            className='min-h-10'
          >
            <Film aria-hidden='true' />
            영상 저장
          </DropdownMenuItem>
          {canManage && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className='min-h-10'>
                <Link href='/library/manage'>
                  <LibraryBig aria-hidden='true' />
                  서재 관리
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className='min-h-10'>
                <Link href='/settings'>
                  <Settings aria-hidden='true' />
                  계정 설정
                </Link>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {saving && (
        <p role='status' className='text-sm text-text-subtle'>
          이미지 만드는 중…
        </p>
      )}
      {videoFailed && (
        <p role='alert' className='text-sm text-text-strong'>
          영상을 만들지 못했어요. 다시 눌러 주세요.
        </p>
      )}
      {saveFailed && (
        <p role='alert' className='text-sm text-text-strong'>
          이미지를 만들지 못했어요. 다시 눌러 주세요.
        </p>
      )}
    </div>
  );
};

export const LibraryRoomProfile = ({
  embedded = false,
  name,
  username,
  bio,
  photo,
  identity,
  card,
  reading,
  readingData,
  yearBooks,
  yearBook,
  candidates,
  visitor,
  shelfLimit,
  canAddBook,
  onSettings,
  settingsLabel,
  onOpenBook,
  onPickYearBook,
  onPlayYear,
  onSaveCard,
  onSaveVideo,
  videoFailed,
  onGuestbook,
  canLeaveGuestbookNote,
  unreadGuestbookCount,
  saving,
  saveFailed,
}: Props) => (
  <section
    id='room-profile'
    aria-label='독서 기록'
    className={
      embedded
        ? 'grid gap-5 px-5 py-5'
        : 'mx-auto grid w-full max-w-4xl scroll-mt-6 gap-8 px-5 py-10 sm:px-8 sm:py-14'
    }
  >
    <RoomProfileDetails
      name={name}
      username={username}
      bio={bio}
      photo={photo}
      identity={identity}
      card={card}
      readingCount={reading.length}
      visitor={visitor}
    />
    <RoomProfileMenu
      canAddBook={canAddBook}
      visitor={visitor}
      username={username}
      card={card}
      onSettings={onSettings}
      settingsLabel={settingsLabel}
      onPlayYear={onPlayYear}
      onSaveCard={onSaveCard}
      onSaveVideo={onSaveVideo}
      videoFailed={videoFailed}
      onGuestbook={onGuestbook}
      canLeaveGuestbookNote={canLeaveGuestbookNote}
      unreadGuestbookCount={unreadGuestbookCount}
      saving={saving}
      saveFailed={saveFailed}
    />
    {shelfLimit && (
      <p className='text-xs text-text-subtle'>
        책장에는 최근 완독 {shelfLimit}권을 보여줘요.
      </p>
    )}
    {readingData && (
      <RenderWhenNear placeholder={<ReadingStatisticsPlaceholder />}>
        <RoomReadingStatistics data={readingData} year={card.year} />
      </RenderWhenNear>
    )}
    <div className='border-t border-line-soft pt-5'>
      <section aria-labelledby='room-year-book'>
        <h2
          id='room-year-book'
          className='text-lg font-semibold text-text-strong'
        >
          {card.year}년의 책
        </h2>
        {yearBook ? (
          <button
            type='button'
            onClick={() => onOpenBook(yearBook)}
            className='mt-3 flex w-full cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 text-left hover:bg-sunken'
          >
            <RoomBookCover book={yearBook} />
            <span className='min-w-0'>
              <span className='block text-sm font-semibold text-text-strong wrap-anywhere'>
                {yearBook.title}
              </span>
              {yearBook.detail?.author && (
                <span className='mt-0.5 block text-xs text-text-subtle'>
                  {yearBook.detail.author}
                </span>
              )}
            </span>
          </button>
        ) : (
          <p className='mt-3 text-sm text-text-subtle'>
            {candidates.length > 1 && !visitor
              ? '후보 중 올해의 책을 골라보세요.'
              : yearBooks.length > 0
                ? '선택한 책이 아직 없어요.'
                : '올해 완독한 책이 아직 없어요.'}
          </p>
        )}
        {!visitor && yearBooks.length > 0 && (
          <details className='mt-3 text-sm'>
            <summary className='w-fit cursor-pointer text-text-body underline-offset-4 hover:underline'>
              {yearBook ? '다른 책 고르기' : '올해의 책 고르기'}
            </summary>
            <label className='mt-2 grid gap-1.5 text-text-subtle'>
              {card.year}년 완독한 책
              <RoomSelect
                value={yearBook?.id ?? ''}
                onChange={(event) => onPickYearBook(event.target.value)}
                className='min-h-10'
              >
                <option value='' disabled>
                  책 선택
                </option>
                {candidates.length > 1 && (
                  <optgroup label='올해의 책 후보'>
                    {candidates.map((book) => (
                      <option key={book.id} value={book.id}>
                        {book.title}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup
                  label={candidates.length > 1 ? '다른 완독 책' : '완독한 책'}
                >
                  {yearBooks
                    .filter(
                      (book) =>
                        candidates.length < 2 || !candidates.includes(book)
                    )
                    .map((book) => (
                      <option key={book.id} value={book.id}>
                        {book.title}
                      </option>
                    ))}
                </optgroup>
              </RoomSelect>
            </label>
            <p className='mt-2 text-xs text-text-subtle'>
              선택은 이 미리보기에 적용돼요.
            </p>
          </details>
        )}
      </section>
    </div>
  </section>
);
