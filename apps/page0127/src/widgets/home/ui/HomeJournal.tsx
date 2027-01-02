import { Suspense } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { isPreOptimizedImageSrc } from '@repo/ui';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronRight,
  Heart,
  MessageCircle,
  Network,
  NotebookPen,
  Plus,
  Search,
  Sparkles,
  UserRound,
} from 'lucide-react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { toKstDateKey } from '@/shared/lib/date';

import {
  calendarEntryId,
  shortDate,
  TICKET_ENTRY_LABEL,
  upcomingGroups,
} from '@/entities/book-calendar/model/bookCalendar';
import {
  BOOK_EVENT_KIND_LABEL,
  type BookEventRow,
} from '@/entities/book-calendar/model/types';
import { COMPATIBILITY_MIN_BOOKS } from '@/entities/compatibility/model/analysisGate';
import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';
import { mapThumb } from '@/entities/story/model/mapThumb';
import {
  formatStoryShortDate,
  storyKindLabel,
  storyMapPath,
  storyPath,
} from '@/entities/story/model/paths';
import { StoryPreviewImage } from '@/entities/story/ui/StoryPreviewImage';
import { getPersonalityImage } from '@/entities/taste-analysis/model/personalityImages';

import {
  nextStep,
  type ReaderShelf,
  type ShelfBook,
  signupPath,
} from '../model/reader';
import { TypingMenu } from './TypingMenu';

import type { StorySummary } from '@/entities/story';

import s from './HomeJournal.module.css';

const official = '/' + OFFICIAL_USERNAME;
const samples = [
  'almond',
  'world-of-children',
  'contradiction',
  'we-do-not-part',
  'greenhouse',
].map((name) => '/images/home-demo/covers/' + name + '.webp');

const Cover = ({ src, title = '' }: { src: string; title?: string }) => {
  return (
    <Image
      src={src}
      alt={title}
      width={95}
      height={142}
      unoptimized={isPreOptimizedImageSrc(src)}
      loading='lazy'
    />
  );
};

const Shelf = ({
  username,
  shelf,
}: {
  username: string | null;
  shelf: ReaderShelf | null;
}) => {
  const action = nextStep(username, shelf);
  const result = shelf?.result;
  const art = result && getPersonalityImage(result.personality_type);
  const empty = username && shelf && !shelf.hasBooks;
  return (
    <section className={s.shelfSection} id='book-ch-pick'>
      <div className={s.collection}>
        <h2>한 권씩, 내 서재가 자라요</h2>
        <p>{action.description}</p>
        {empty ? (
          <CtaLink
            location='home_first_book'
            className={s.first}
            href='/books/add'
          >
            <Plus size={24} />첫 책 꽂기
          </CtaLink>
        ) : shelf?.books.length ? (
          <div
            className={s.shelf}
            aria-label={username ? '내 서재 도서' : '공식 서재 도서'}
            role='group'
          >
            {shelf.books.map((book) => (
              <Link
                prefetch={false}
                key={book.id}
                href={'/' + (username ?? OFFICIAL_USERNAME) + '/' + book.id}
              >
                <Cover src={book.cover_image!} title={book.title} />
              </Link>
            ))}
          </div>
        ) : (
          !username &&
          !result && (
            <div className={s.shelf} aria-hidden>
              {samples.map((src) => (
                <span key={src}>
                  <Cover src={src} />
                </span>
              ))}
            </div>
          )
        )}
      </div>
      <div className={s.actions}>
        {result && (
          <Link
            prefetch={false}
            className={s.result}
            href={username ? '/dashboard/taste-analysis' : official + '/taste'}
          >
            {art && (
              <Image
                unoptimized={isPreOptimizedImageSrc(art)}
                alt=''
                src={art}
                width={78}
                height={78}
              />
            )}
            <div>
              <small>
                {username ? '내 취향 분석' : '공식 서재 분석'} ·{' '}
                {toKstDateKey(new Date(result.created_at)).replaceAll('-', '.')}
              </small>
              <h3>{result.personality_type}</h3>
              {result.headline && <p>{result.headline}</p>}
              <strong>
                분석 결과 전체 보기 <ChevronRight size={15} />
              </strong>
            </div>
          </Link>
        )}
        {(!result || !username) && (
          <CtaLink
            observeHome
            location={username ? 'home_journal_next' : 'home_journal_join'}
            className={s.primary}
            href={action.href}
            prefetch={false}
          >
            {action.label}
            <ArrowRight size={18} />
          </CtaLink>
        )}
        {username && (
          <Link
            prefetch={false}
            className={s.notes}
            href={'/' + username + '/quotes'}
          >
            <NotebookPen size={22} />
            <span>
              <strong>문장 노트</strong>
              <small>내가 남긴 문장과 오늘의 문장 모아보기</small>
            </span>
            <ChevronRight size={17} />
          </Link>
        )}
      </div>
    </section>
  );
};

// 4:5 카드의 object-fit: cover는 가로로 긴 원본을 높이에 맞춰 확대한 뒤 자른다.
// 실제 필요한 원본 너비(모바일 본문 안쪽의 34%, PC 최대 150px)에 이 배율을 반영한다.
const leadImageSizes = (width: number, height: number) => {
  const scale = height > 0 ? Math.max(1, (width / height) * 1.25) : 1;
  return `(max-width: 759px) calc(${Math.ceil(34 * scale)}vw - ${Math.floor(27 * scale)}px), ${Math.ceil(150 * scale)}px`;
};

const StoryThumb = ({
  lead = false,
  story,
  covers,
}: {
  lead?: boolean;
  story: StorySummary;
  covers: ShelfBook[];
}) => {
  const fallbackSrc =
    covers.find((book) => book.id === story.bookId)?.cover_image ??
    '/brand/app-icon-96.webp';
  const image = story.coverImage ?? mapThumb(story) ?? story.shareImage;
  return image ? (
    <StoryPreviewImage
      src={image.src}
      fallbackSrc={fallbackSrc}
      width={image.width}
      height={image.height}
      alt=''
      sizes={
        lead
          ? leadImageSizes(image.width, image.height)
          : '(max-width:640px) 112px, 168px'
      }
      style={{ objectPosition: story.coverPosition }}
    />
  ) : story.bookId && covers.some((book) => book.id === story.bookId) ? (
    <Cover src={fallbackSrc} />
  ) : null;
};

const Stories = ({
  stories,
  covers,
  member,
}: {
  stories: StorySummary[];
  covers: ShelfBook[];
  member: boolean;
}) => {
  const [lead, ...more] = stories.slice(0, 3);
  return (
    <section>
      <div className={s.heading}>
        <h2>책 이야기</h2>
        <CtaLink location='home_story_list' href='/blog' prefetch={false}>
          전체 보기
          <ChevronRight />
        </CtaLink>
      </div>
      {lead && (
        <div className={s.stories}>
          <CtaLink
            location='home_story'
            href={storyPath(lead.slug)}
            className={s.lead}
            prefetch={false}
          >
            <div>
              <small>
                {storyKindLabel(lead)}　{formatStoryShortDate(lead.publishedAt)}
              </small>
              <h3>{lead.title}</h3>
              <p>{lead.description}</p>
              <strong>
                글 읽기 <ArrowRight size={16} />
              </strong>
            </div>
            <StoryThumb lead story={lead} covers={covers} />
          </CtaLink>
          {more.length > 0 && (
            <div className={s.list}>
              {more.map((story) => (
                <article key={story.id}>
                  <CtaLink
                    location='home_story'
                    href={storyPath(story.slug)}
                    prefetch={false}
                  >
                    <StoryThumb story={story} covers={covers} />
                    <div>
                      <small>
                        {(story.kind !== 'exhibition' && story.bookTitle) ||
                          storyKindLabel(story)}
                      </small>
                      <h3>{story.title}</h3>
                    </div>
                  </CtaLink>
                  {mapThumb(story) && (
                    <Link
                      className={s.map}
                      href={storyMapPath(story.slug)}
                      prefetch={false}
                    >
                      <Network size={15} />
                      인물관계도
                    </Link>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}
      <CtaLink
        location='home_official'
        href={official}
        prefetch={false}
        className={s.banner}
      >
        {!!covers.length && (
          <span className={s.fan}>
            {covers.map((book) => (
              <Cover key={book.id} src={book.cover_image!} />
            ))}
          </span>
        )}
        <div>
          <h3>page0127.은 어떤 독자일까요?</h3>
          <span className={s.perks}>
            <span>
              <ChartNoAxesColumn />
              독서 통계
            </span>
            <span>
              <Sparkles />
              취향 분석
            </span>
            <span>
              {member ? (
                <>
                  <Heart />
                  독서 케미
                </>
              ) : (
                <>
                  <CalendarDays />
                  독서 달력
                </>
              )}
            </span>
          </span>
        </div>
        <strong>
          공식 서재 구경하기 <ArrowRight size={17} />
        </strong>
      </CtaLink>
    </section>
  );
};

const bingoCovers = [
  samples[4],
  samples[0],
  null,
  null,
  samples[1],
  null,
  samples[3],
  null,
  samples[2],
];

const Bingo = ({ books = false }: { books?: boolean }) => (
  <span aria-hidden className={books ? s.bingo : s.mini}>
    {bingoCovers.map((src, i) => (
      <i key={i}>{books && src && <Cover src={src} />}</i>
    ))}
    {books && (
      <span className={s.stamp}>
        <svg viewBox='0 0 105 24' fill='currentColor' fillRule='evenodd'>
          <title>BINGO!</title>
          <path d='M0 0H15L18 3V10L16 12 18 14V21L15 24H0V20H2V4H0Z M8 5V10H12V5Z M8 14V19H12V14Z' />
          <path d='M20 0H32V4H29V20H32V24H20V20H23V4H20Z' />
          <path d='M34 0H42L49 13V4H47V0H57V4H55V24H49L42 11V20H44V24H34V20H36V4H34Z' />
          <path d='M62 0H73L76 3V8H70V5H65V19H70V15H67V11H76V21L73 24H62L59 21V3Z' />
          <path d='M82 0H92L96 4V20L92 24H82L78 20V4Z M84 5V19H90V5Z' />
          <path d='M98 0H105L104 16H99Z M98.5 18H104.5V24H98.5Z' />
        </svg>
      </span>
    )}
  </span>
);

const Chemistry = ({ guest }: { guest: boolean }) => (
  <span className={s.pair} aria-hidden>
    <Cover src={samples[0]} />
    <Cover src={samples[4]} />
    <span className={s.score}>
      {guest && (
        <svg
          className={s.arc}
          viewBox='0 0 50 50'
          fill='none'
          strokeWidth='3.5'
        >
          <circle cx='25' cy='25' r='22' stroke='#fbe1e6' />
          <circle
            cx='25'
            cy='25'
            r='22'
            stroke='currentColor'
            strokeLinecap='round'
            pathLength='100'
            strokeDasharray='87 100'
            transform='rotate(-90 25 25)'
          />
        </svg>
      )}
      <Heart className={s.heart} />
      {guest && <b>87점</b>}
    </span>
  </span>
);

const Playground = () => {
  return (
    <section>
      <h2>독서 놀이터</h2>
      <div className={s.tiles}>
        <TypingMenu />
        <CtaLink
          observeHome
          location='home_journal_taste'
          href='/taste-test?from=home_journal_taste'
          prefetch={false}
        >
          <Sparkles />
          <span>
            독서 성향 테스트<small>내 유형 찾기</small>
          </span>
        </CtaLink>
        <CtaLink
          observeHome
          location='home_bingo'
          href='/book-bingo'
          prefetch={false}
        >
          <Bingo />
          <span>
            독서 습관 빙고<small>내 습관 체크하기</small>
          </span>
        </CtaLink>
      </div>
    </section>
  );
};

const formatPeriodDate = (date: string, other: string) =>
  date.slice(0, 4) === other.slice(0, 4)
    ? shortDate(date)
    : date.replaceAll('-', '.');
const Calendar = ({ events }: { events: BookEventRow[] }) => {
  const today = toKstDateKey(new Date());
  const { ongoing, months } = upcomingGroups(events, today);
  const items = [];
  const seen = new Set<string>();
  for (const entry of [
    ...ongoing,
    ...months.flatMap((month) => month.entries),
  ]) {
    if (seen.has(entry.row.id)) continue;
    seen.add(entry.row.id);
    items.push(entry);
    if (items.length === 3) break;
  }
  return (
    <section>
      <div className={s.heading}>
        <h2>전시·도서전 일정</h2>
        <CtaLink
          location='home_calendar'
          href='/book-calendar'
          prefetch={false}
        >
          전체 일정
          <ChevronRight />
        </CtaLink>
      </div>
      <div className={s.events}>
        {items.map((entry) => {
          const row = entry.row;
          const period = entry.type === 'period' ? entry.occurrence : null;
          const active = period && period.start <= today;
          const date = active ? period.end : entry.date;
          const day = ['일', '월', '화', '수', '목', '금', '토'][
            new Date(date).getUTCDay()
          ];
          // 브라우저의 fragment 이동으로 목록의 :target 강조까지 적용한다.
          return (
            <a
              key={row.id}
              data-kind={row.kind}
              href={'/book-calendar?v=list#' + calendarEntryId(entry)}
            >
              <time dateTime={date}>
                <b>{Number(date.slice(5, 7))}월</b>
                <strong>{Number(date.slice(8))}</strong>
                <span>
                  {day}요일
                  {active && period.start !== period.end ? ' 마감' : ''}
                </span>
              </time>
              <div>
                <div className={s.eventMeta}>
                  <b>
                    {BOOK_EVENT_KIND_LABEL[row.kind]} ·{' '}
                    {entry.type !== 'period'
                      ? TICKET_ENTRY_LABEL[entry.type]
                      : active
                        ? '진행 중'
                        : '예정'}
                  </b>
                  {period && (
                    <small>
                      {formatPeriodDate(period.start, period.end)}
                      {period.end !== period.start && (
                        <> – {formatPeriodDate(period.end, period.start)}</>
                      )}
                    </small>
                  )}
                </div>
                <h3>{row.title}</h3>
                {row.place && <p>{row.place}</p>}
              </div>
              <ChevronRight size={16} />
            </a>
          );
        })}
      </div>
    </section>
  );
};

const Activities = ({
  username,
  demo,
}: {
  username: string | null;
  demo: boolean;
}) => {
  const login = (href: string) =>
    username ? href : '/login?redirect=' + encodeURIComponent(href);
  const ownOfficial = username === OFFICIAL_USERNAME;
  return (
    <>
      {!ownOfficial && !demo && (
        <section className={s.activities}>
          <h2>내 책으로 즐기기</h2>
          <div className={s.rows}>
            <CtaLink
              location='home_wishlist_bingo'
              href={
                username
                  ? '/' + username + '?year=wishlist'
                  : login('/dashboard')
              }
              prefetch={false}
            >
              <Bingo books />
              <div>
                <h3>내 책으로 빙고</h3>
                <p>
                  {username
                    ? '내 서재의 ‘읽고 싶어요’에서 빙고판을 채워 보세요.'
                    : '읽고 싶은 책으로 빙고판을 만들고 한 권씩 완성해요.'}
                </p>
                <span className={s.playAction}>
                  {username ? '내 서재에서 빙고 찾기' : '내 서재에서 시작하기'}
                  <ChevronRight />
                </span>
              </div>
            </CtaLink>
            <Link href={official + '/compatibility'} prefetch={false}>
              <Chemistry guest={!username} />
              <div>
                <h3>
                  독서 케미
                  {!username && <span className={s.example}>점수 예시</span>}
                </h3>
                <p>
                  각자 완독한 책 {COMPATIBILITY_MIN_BOOKS}권을 공개하고 평가하면
                  취향을 비교해요.
                </p>
                <span className={s.playAction}>
                  공식 서재와 케미 보기
                  <ChevronRight />
                </span>
              </div>
            </Link>
          </div>
          {!username && (
            <CtaLink
              observeHome
              location='home_activities_join'
              href={signupPath}
              prefetch={false}
              className={s.primary}
            >
              내 서재 만들기
              <ArrowRight size={19} />
            </CtaLink>
          )}
        </section>
      )}
      <section>
        <h2>함께 읽기</h2>
        <div className={s.rows}>
          <Link href={login('/feed')} prefetch={false}>
            <span className={s.social}>
              <BookOpen />
              <MessageCircle />
            </span>
            <div>
              <h3>라운지</h3>
              <p>다른 독자들의 새로운 기록을 만나 보세요.</p>
            </div>
            <ChevronRight />
          </Link>
          <Link href={login('/search')} prefetch={false}>
            <span className={s.social}>
              <UserRound />
              <Search />
            </span>
            <div>
              <h3>리더 찾기</h3>
              <p>궁금한 독자를 찾아 서재를 구경해 보세요.</p>
            </div>
            <ChevronRight />
          </Link>
        </div>
      </section>
    </>
  );
};

type StoryFeed = { stories: StorySummary[]; covers: ShelfBook[] };
type Pending = {
  shelf: Promise<ReaderShelf | null>;
  stories: Promise<StoryFeed>;
  events: Promise<BookEventRow[]>;
};
type Props = {
  username: string | null;
  profileUnavailable?: boolean;
  shelf?: ReaderShelf | null;
  stories?: StorySummary[];
  covers?: ShelfBook[];
  events?: BookEventRow[];
  pending?: Pending;
  demo: boolean;
};

const ShelfData = async ({
  username,
  data,
}: {
  username: string | null;
  data: Pending['shelf'];
}) => {
  const shelf = await data;
  return <Shelf username={username} shelf={shelf} />;
};

const StoryData = async ({
  member,
  data,
}: {
  member: boolean;
  data: Pending['stories'];
}) => {
  const feed = await data;
  return <Stories member={member} {...feed} />;
};

const CalendarData = async ({ data }: { data: Pending['events'] }) => {
  const events = await data;
  return <Calendar events={events} />;
};
export const HomeJournal = ({
  username,
  profileUnavailable = false,
  shelf = null,
  stories = [],
  covers = [],
  events = [],
  pending,
  demo,
}: Props) => {
  const member = !!username && username !== OFFICIAL_USERNAME && !demo;
  return (
    <div className={s.journal}>
      {!profileUnavailable &&
        (pending ? (
          <Suspense fallback={<Shelf username={username} shelf={null} />}>
            <ShelfData username={username} data={pending.shelf} />
          </Suspense>
        ) : (
          <Shelf username={username} shelf={shelf} />
        ))}
      {pending ? (
        <Suspense
          fallback={<Stories member={member} stories={[]} covers={[]} />}
        >
          <StoryData member={member} data={pending.stories} />
        </Suspense>
      ) : (
        <Stories member={member} stories={stories} covers={covers} />
      )}
      <Playground />
      {pending ? (
        <Suspense fallback={<Calendar events={[]} />}>
          <CalendarData data={pending.events} />
        </Suspense>
      ) : (
        <Calendar events={events} />
      )}
      {!profileUnavailable && <Activities username={username} demo={demo} />}
    </div>
  );
};
