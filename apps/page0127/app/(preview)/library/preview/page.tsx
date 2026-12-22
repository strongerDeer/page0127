import Link from 'next/link';
import { notFound } from 'next/navigation';

import { createClient } from '@/shared/config/supabase/server';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { getPrivateCompletedBookRows } from '@/entities/book/api/getMaskedPrivateBooks';
import { getFollowSnapshot } from '@/entities/follow/api/getFollowSnapshot';
import { getProfile } from '@/entities/profile/api/getProfile';
import { getProfileByUsername } from '@/entities/profile/api/getProfileByUsername';
import { getReadingGoals } from '@/entities/profile/api/getReadingGoals';
import { toDisplayName } from '@/entities/profile/model/displayName';
import { getPublicTasteHistory } from '@/entities/taste-analysis/api/getPublicTasteHistory';
import { getPublicTasteTestResult } from '@/entities/taste-test/server';

import { getBadgeActivity } from '@/features/badge/api/getBadgeActivity';
import { getCalendarSentence } from '@/features/daily-sentence/api/getCalendarSentence';
import {
  compareShelfOrder,
  GrowingLibraryPreview,
  newYearOf,
  seasonOfMonth,
  seoulMinutes,
  seoulMonth,
  seoulMonthDay,
  seoulYear,
  toShelfBook,
} from '@/features/growing-library';
import { getGuestbookPage } from '@/features/growing-library/api/getGuestbookPage';
import { getRoomPersonalityResult } from '@/features/growing-library/api/getRoomPersonalityResult';
import { getShelfBookDimensions } from '@/features/growing-library/api/getShelfBookDimensions';
import { verifyRoomExport } from '@/features/growing-library/api/verifyRoomExport';
import { exportRoomBadges, recentRoomBadges } from '@/features/growing-library/model/roomBadge';
import {
  DESK_STACK_MAX,
  FLOOR_STACK_MAX,
  recentShelfBooks,
} from '@/features/growing-library/model/roomGrowthLayout';
import { roomReadingData } from '@/features/growing-library/model/roomReadingData';
import { RoomBooksError } from '@/features/growing-library/ui/RoomBooksError';

import { getLibraryBooks } from '@/widgets/public-library/api/getLibraryBooks';
import { toReaderCard } from '@/widgets/public-library/model/readerCard';

import { TASTE_EXAMPLES } from './tasteExamples';

import type { Metadata } from 'next';

type PageProps = {
  searchParams: Promise<{
    u?: string | string[];
    example?: string | string[];
    sample?: string | string[];
    decor?: string | string[];
  }>;
};

/**
 * 자라는 서재 미리보기 — 관리자만 (HJ A안, 2026-12-07)
 *
 * 공개 서재에 붙이기 전에 실제 책으로 그림·배치를 확인하는 화면이다.
 *
 * 접근: 첫 줄에서 assertAdmin() — 관리자가 아니면(비로그인 포함) 404 로 페이지가 있다는 것부터 숨긴다.
 * 레이아웃이 아니라 **페이지 안에서** 부르는 이유: App Router 는 레이아웃과 페이지를 병렬로 그려서,
 * 레이아웃이 404 를 던져도 이미 만든 페이지 조각(RSC 데이터)이 응답에 실릴 수 있다
 * (app/admin-assert-usage.test.ts 의 2026-11-24 확인). 데이터를 읽기 전에 막아야 한다.
 * `/admin` 아래에 두지 않은 이유는 운영 콘솔 메뉴(사이드바)가 9:16 화면을 가리기 때문이다.
 * 새 최상위 주소(`/preview`)를 만들지 않고 이미 예약어인 `/library` 아래에 둔 이유: 최상위 주소는
 * 사용자 아이디(`/[username]`)와 겹쳐서 예약어 목록 + DB 함수 마이그레이션이 같이 필요하다
 * (entities/profile/model/username.ts). 그림도 같은 이유로 public/images/ 아래에 둔다.
 *
 * 누구 책: 기본은 관리자 본인 서재(주인 규칙 = 보관한 책까지 전부). `?u=아이디` 를 붙이면
 * 그 사람 서재를 **방문자 규칙**으로 본다 — 공개 서재와 같은 getLibraryBooks(공개만) +
 * getMaskedPrivateBooks(비공개 완독은 북커버). 관리자라고 남의 비공개 책 제목을 보지 않는다.
 *
 * 선반에는 다 읽은 책만, 재독은 한 권으로(dedupeReadings) 꽂는다. 공개 서재 책장과 같은 규칙이다.
 */
const GrowingLibraryPreviewPage = async ({ searchParams }: PageProps) => {
  const admin = await assertAdmin();
  const { u, example, sample: showSample, decor } = await searchParams;
  const username = typeof u === 'string' ? u.trim() : '';
  const exampleView = username
    ? undefined
    : TASTE_EXAMPLES.find(({ id }) => id === example);
  const personalityPreview = exampleView?.id === 'personality';
  const sample =
    personalityPreview && showSample !== '1' ? undefined : exampleView;

  const profile = username
    ? await getProfileByUsername(username)
    : await getProfile(admin.id);
  if (!profile) notFound();

  const isOwnLibrary = profile.id === admin.id;
  const supabase = sample ? null : await createClient();
  const now = new Date();
  const [
    books,
    privateRows,
    tasteHistory,
    test,
    follows,
    readingGoals,
    visitor,
    guestbookPage,
    sentence,
    badgeActivity,
  ] = await Promise.all([
    sample ? Promise.resolve([]) : getLibraryBooks(profile.id, !isOwnLibrary),
    isOwnLibrary
      ? Promise.resolve([])
      : getPrivateCompletedBookRows(profile.id),
    sample ? Promise.resolve([]) : getPublicTasteHistory(profile.id),
    supabase && isOwnLibrary
      ? getRoomPersonalityResult(supabase, profile.id, 'test')
      : sample
        ? Promise.resolve(null)
        : getPublicTasteTestResult(profile.id),
    supabase
      ? getFollowSnapshot(supabase, profile.id, null)
      : Promise.resolve(null),
    supabase && isOwnLibrary
      ? getReadingGoals(profile.id)
      : Promise.resolve([]),
    isOwnLibrary ? Promise.resolve(null) : getProfile(admin.id),
    supabase ? getGuestbookPage(profile.id, admin.id) : Promise.resolve(null),
    supabase ? getCalendarSentence(supabase, admin.id, now) : null,
    sample ? undefined : getBadgeActivity(profile.id),
  ]);

  if (books === null) return <RoomBooksError />;

  const ownerName = sample?.name ?? toDisplayName(profile);
  const year = seoulYear(now);
  const {
    completed,
    card: shareCard,
    publicCompleted,
    publicShelf,
    statistics,
  } = roomReadingData({
    books,
    privateRows,
    ownerId: profile.id,
    ownerName,
    audience: isOwnLibrary ? 'owner' : 'visitor',
    goals: readingGoals,
    year,
  });
  // 책상 위: 읽는 중 — 가장 최근에 시작한 책을 펼쳐 두고 나머지는 쌓는다.
  // 책상 옆: 읽고 싶어요 — 오래 담아 둔 책이 아래, 최근에 담은 책이 맨 위.
  const reading = books
    .filter((book) => book.status === 'reading')
    .sort((a, b) =>
      (b.start_date ?? b.created_at).localeCompare(a.start_date ?? a.created_at)
    );
  const wanted = books
    .filter((book) => book.status === 'want_to_read')
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  completed.sort(compareShelfOrder);
  publicCompleted.sort(compareShelfOrder);
  const dimensions = supabase
    ? await getShelfBookDimensions(supabase, [
        ...recentShelfBooks(completed),
        ...recentShelfBooks(publicCompleted),
        ...reading.slice(0, DESK_STACK_MAX),
        ...wanted.slice(0, FLOOR_STACK_MAX),
      ])
    : undefined;
  const toRoomBook = (book: (typeof books)[number]) =>
    toShelfBook(book, dimensions?.get(book.isbn ?? ''));

  const shelfBooks =
    sample?.books.map((book) => ({ ...book, demo: true })) ??
    completed.map(toRoomBook);
  const analysis = tasteHistory[0];
  const badgeInput = {
    readingGoal: profile.reading_goal,
    firstTasteAnalysisAt: tasteHistory.at(-1)?.created_at ?? null,
    activity: badgeActivity,
  };
  const { identity } = toReaderCard({
    latestType: analysis?.personality_type,
    categories: publicShelf.categories,
    yearBooks: publicShelf.yearBooks,
    totalBooks: publicShelf.totalBooks,
  });
  return (
    <main className='min-h-screen bg-background'>
      <GrowingLibraryPreview
        key={sample?.id ?? `${profile.id}:${personalityPreview}`}
        books={shelfBooks}
        publicBooks={sample ? undefined : publicCompleted.map(toRoomBook)}
        verifyExport={isOwnLibrary && !sample ? verifyRoomExport.bind(null, profile.id) : undefined}
        exampleBooks={Boolean(sample)}
        personalityPreview={personalityPreview}
        openDecorOnLoad={decor === '1'}
        canPreviewGrowth={Boolean(admin)}
        ownerName={ownerName}
        visitorView={!isOwnLibrary}
        calendarSentence={sentence ?? undefined}
        deskBadges={sample ? [] : recentRoomBadges({ ...badgeInput, books })}
        exportBadges={isOwnLibrary && !sample
          ? exportRoomBadges({ ...badgeInput, books: publicCompleted })
          : undefined}
        guestbook={
          sample
            ? undefined
            : {
                roomId: profile.id,
                writer:
                  visitor && !isDemoUser(admin) ? toDisplayName(visitor) : null,
                canManage: isOwnLibrary && !isDemoUser(admin),
                canReport: !isDemoUser(admin),
                initial: guestbookPage,
              }
        }
        presentation={{
          username: sample ? null : profile.username,
          bio: sample ? null : profile.bio,
          identity: sample
            ? null
            : {
                title: identity?.name ?? null,
                headline: analysis?.headline?.trim() || null,
                topics:
                  analysis?.liked_topics
                    ?.filter((topic) => topic.trim())
                    .slice(0, 3) ?? [],
                test: test?.name ?? null,
                followers: follows?.stats.followers_count ?? null,
                following: follows?.stats.following_count ?? null,
                analysis: analysis
                  ? {
                      date: new Intl.DateTimeFormat('ko-KR', {
                        month: 'long',
                        day: 'numeric',
                        timeZone: 'Asia/Seoul',
                      }).format(new Date(analysis.created_at)),
                      href: isOwnLibrary
                        ? `/dashboard/taste-analysis/${analysis.id}`
                        : null,
                    }
                  : null,
                goal:
                  profile.reading_goal?.year === year
                    ? profile.reading_goal.target
                    : null,
              },
          readingData: sample ? null : statistics,
          visitorName: visitor ? toDisplayName(visitor) : null,
          settingsIntro: (
            <div className='px-5 pb-4'>
              <p className='mt-1 text-[13px] text-text-subtle'>
                관리자만 보는 화면이에요. 설정은 저장되지 않아요.{' '}
                {isOwnLibrary ? (
                  <>
                    다른 서재는 주소 끝에 <code>?u=아이디</code>를 붙여 방문자
                    규칙으로 볼 수 있어요.
                  </>
                ) : (
                  <Link
                    href='/library/preview'
                    className='underline underline-offset-2'
                  >
                    내 서재로 돌아가기
                  </Link>
                )}
              </p>
              {isOwnLibrary && (
                <div className='mt-2 flex flex-wrap gap-x-3 text-[13px] text-text-strong'>
                  {exampleView && (
                    <Link
                      className='underline underline-offset-2'
                      href='/library/preview'
                    >
                      내 책으로 돌아가기
                    </Link>
                  )}
                  {personalityPreview && (
                    <Link
                      className='underline underline-offset-2'
                      href={
                        sample
                          ? '/library/preview?example=personality'
                          : '/library/preview?example=personality&sample=1'
                      }
                    >
                      {sample
                        ? '내 완독 기록으로 보기'
                        : '성향 기능 예시 책으로 보기'}
                    </Link>
                  )}
                  {TASTE_EXAMPLES.filter(
                    ({ id }) => id !== exampleView?.id
                  ).map(({ id, name }) => (
                    <Link
                      key={id}
                      className='underline underline-offset-2'
                      href={`/library/preview?example=${id}`}
                    >
                      {name}로 보기
                    </Link>
                  ))}
                </div>
              )}
              {sample && (
                <p className='mt-1 text-[13px] text-text-subtle'>
                  책과 감상은 기능 확인용 예시예요.
                </p>
              )}
            </div>
          ),
        }}
        initialMinutes={seoulMinutes(new Date())}
        initialSeason={seasonOfMonth(seoulMonth(new Date()))}
        initialNewYear={newYearOf(new Date())}
        initialDate={seoulMonthDay(new Date())}
        profilePhoto={sample ? null : (profile.photo_url ?? null)}
        deskBooks={{
          reading: reading.map(toRoomBook),
          wanted: wanted.map(toRoomBook),
        }}
        card={
          sample
            ? {
                ownerName,
                year,
                yearCount: shelfBooks.filter((book) =>
                  book.completedOn?.startsWith(`${year}-`)
                ).length,
                totalCount: shelfBooks.length,
                yearBook: null,
              }
            : shareCard
        }
      />
    </main>
  );
};

export default GrowingLibraryPreviewPage;

export const metadata: Metadata = {
  title: '자라는 서재 미리보기 | page0127.',
  robots: { index: false, follow: false },
};
