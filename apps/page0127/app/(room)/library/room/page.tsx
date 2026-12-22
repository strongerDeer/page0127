import { Suspense } from 'react';

import { notFound, redirect } from 'next/navigation';

import { createClient } from '@/shared/config/supabase/server';
import { getAdminEmails, isAdminEmail } from '@/shared/lib/admin/config';
import { ONBOARDING_PATH } from '@/shared/lib/auth/onboardingRedirect';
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
  seoulMonthDay,
  seoulYear,
  toShelfBook,
} from '@/features/growing-library';
import {
  getGuestbookPage,
  getGuestbookUnreadCount,
} from '@/features/growing-library/api/getGuestbookPage';
import { getPublishedRoomAppearance } from '@/features/growing-library/api/getPublishedRoomAppearance';
import { getRoomPersonalityResult } from '@/features/growing-library/api/getRoomPersonalityResult';
import { getShelfBookDimensions } from '@/features/growing-library/api/getShelfBookDimensions';
import { canAccessGrowingLibrary } from '@/features/growing-library/api/roomAccess';
import { verifyRoomExport } from '@/features/growing-library/api/verifyRoomExport';
import { cityWindowPlace } from '@/features/growing-library/config/backgrounds';
import { exportRoomBadges, recentRoomBadges } from '@/features/growing-library/model/roomBadge';
import { eligibleRoomDecor } from '@/features/growing-library/model/roomDecor';
import {
  DESK_STACK_MAX,
  FLOOR_STACK_MAX,
  recentShelfBooks,
} from '@/features/growing-library/model/roomGrowthLayout';
import { isRoomResultSource } from '@/features/growing-library/model/roomPersonalityResult';
import { roomReadingData } from '@/features/growing-library/model/roomReadingData';
import { PersonalGrowingLibrary } from '@/features/growing-library/ui/PersonalGrowingLibrary';
import { RoomBooksError } from '@/features/growing-library/ui/RoomBooksError';
import { SignupTracker } from '@/features/onboarding';
import { PendingShelfClaimer } from '@/features/shelf-preview/ui/PendingShelfClaimer';

import { getLibraryBooks } from '@/widgets/public-library/api/getLibraryBooks';
import { toReaderCard } from '@/widgets/public-library/model/readerCard';

import { saveRoomSettingsAction } from './actions';

import type { Metadata } from 'next';

type Props = {
  searchParams: Promise<{
    source?: string | string[];
    u?: string | string[];
    decor?: string | string[];
    placedBook?: string | string[];
    firstBook?: string | string[];
    window?: string | string[];
  }>;
};

const GrowingLibraryRoomPage = async ({ searchParams }: Props) => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { source, u, decor, placedBook, firstBook, window } =
    await searchParams;
  const windowCity = cityWindowPlace(window);
  const username = typeof u === 'string' ? u.trim() : '';
  const roomSearch = new URLSearchParams();
  if (username) roomSearch.set('u', username);
  if (isRoomResultSource(source)) roomSearch.set('source', source);
  if (decor === '1') roomSearch.set('decor', '1');
  if (windowCity) roomSearch.set('window', windowCity);
  const roomQuery = roomSearch.toString();
  const roomPath = roomQuery ? `/library/room?${roomQuery}` : '/library/room';
  if (!user || !(await canAccessGrowingLibrary(user))) notFound();

  const viewer = await getProfile(user.id);
  if (!viewer?.username || !viewer.onboarded_at) {
    redirect(`${ONBOARDING_PATH}?next=${encodeURIComponent(roomPath)}`);
  }

  const profile =
    username && username !== viewer.username
      ? await getProfileByUsername(username)
      : viewer;
  if (!profile?.username || !profile.onboarded_at) notFound();

  const isOwner = profile.id === user.id;
  const canWrite = !isDemoUser(user);
  const now = new Date();
  const [
    books,
    privateRows,
    test,
    notes,
    sentence,
    appearance,
    tasteHistory,
    follows,
    goals,
    publicTest,
    badgeActivity,
    unreadGuestbookCount,
  ] = await Promise.all([
    getLibraryBooks(profile.id, !isOwner),
    isOwner ? Promise.resolve([]) : getPrivateCompletedBookRows(profile.id),
    isOwner
      ? getRoomPersonalityResult(supabase, user.id, 'test')
      : Promise.resolve(null),
    getGuestbookPage(profile.id, user.id),
    getCalendarSentence(supabase, user.id, now),
    getPublishedRoomAppearance(profile.id, isOwner ? supabase : undefined),
    getPublicTasteHistory(profile.id),
    getFollowSnapshot(supabase, profile.id, null),
    isOwner ? getReadingGoals(profile.id) : [],
    isOwner ? null : getPublicTasteTestResult(profile.id),
    getBadgeActivity(profile.id),
    isOwner && canWrite ? getGuestbookUnreadCount(supabase, user.id) : null,
  ]);
  if (books === null) return <RoomBooksError />;

  const reading = books
    .filter((book) => book.status === 'reading' && (isOwner || book.is_public))
    .sort((a, b) =>
      (b.start_date ?? b.created_at).localeCompare(a.start_date ?? a.created_at)
    );
  const wanted = books
    .filter(({ status }) => isOwner && status === 'want_to_read')
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const ownerName = toDisplayName(profile);
  const badgeInput = {
    readingGoal: profile.reading_goal,
    firstTasteAnalysisAt: tasteHistory.at(-1)?.created_at ?? null,
    activity: badgeActivity,
  };
  const date = seoulMonthDay(now);
  const year = seoulYear(now);
  const { completed, card, publicCompleted, publicShelf, statistics } = roomReadingData({
    books,
    privateRows,
    ownerId: profile.id,
    ownerName,
    audience: isOwner ? 'owner' : 'visitor',
    goals,
    year,
  });
  const latestTaste = tasteHistory[0];
  const { identity } = toReaderCard({
    latestType: latestTaste?.personality_type,
    categories: publicShelf.categories,
    totalBooks: publicShelf.totalBooks,
    yearBooks: publicShelf.yearBooks,
  });
  completed.sort(compareShelfOrder);
  publicCompleted.sort(compareShelfOrder);
  const dimensions = await getShelfBookDimensions(supabase, [
    ...recentShelfBooks(completed),
    ...recentShelfBooks(publicCompleted),
    ...reading.slice(0, DESK_STACK_MAX),
    ...wanted.slice(0, FLOOR_STACK_MAX),
  ]);
  const sizeOf = (isbn: string | null) => dimensions.get(isbn ?? '');
  const room = {
    verifyExport: isOwner ? verifyRoomExport.bind(null, profile.id) : undefined,
    ownerName,
    books: completed.map((book) => toShelfBook(book, sizeOf(book.isbn))),
    publicBooks: publicCompleted.map((book) => toShelfBook(book, sizeOf(book.isbn))),
    placedBookId: isOwner
      ? completed.find(({ id }) => id === (placedBook ?? firstBook))?.id
      : undefined,
    initialMinutes: seoulMinutes(now),
    initialSeason: seasonOfMonth(date.month),
    initialNewYear: newYearOf(now),
    initialDate: date,
    profilePhoto: profile.photo_url ?? null,
    deskBooks: {
      reading: reading.map((book) => toShelfBook(book, sizeOf(book.isbn))),
      wanted: wanted.map((book) => toShelfBook(book, sizeOf(book.isbn))),
    },
    card,
    initialRoomStyle: appearance.style,
    windowCity,
    roomAvatar: appearance.avatar,
    roomAvatarLook: appearance.avatarLook,
    roomDecor: eligibleRoomDecor(appearance.decor, completed),
    deskBadges: recentRoomBadges({ ...badgeInput, books }),
    exportBadges: isOwner ? exportRoomBadges({ ...badgeInput, books: publicCompleted }) : undefined,
    presentation: {
      username: profile.username,
      bio: profile.bio,
      profileEditHref: isOwner && canWrite ? '/settings' : undefined,
      profileHref: `/${encodeURIComponent(profile.username)}`,
      identity: {
        title: identity?.name ?? null,
        headline: latestTaste?.headline?.trim() || null,
        topics:
          latestTaste?.liked_topics
            ?.filter((topic) => topic.trim())
            .slice(0, 3) ?? [],
        test: test?.name ?? publicTest?.name ?? null,
        followers: follows?.stats.followers_count ?? null,
        following: follows?.stats.following_count ?? null,
        analysis: latestTaste
          ? {
              date: new Intl.DateTimeFormat('ko-KR', {
                month: 'long',
                day: 'numeric',
                timeZone: 'Asia/Seoul',
              }).format(new Date(latestTaste.created_at)),
              href: isOwner
                ? `/dashboard/taste-analysis/${latestTaste.id}`
                : null,
            }
          : null,
        goal:
          profile.reading_goal?.year === year
            ? profile.reading_goal.target
            : null,
      },
      readingData: statistics,
      visitorName: !isOwner ? toDisplayName(viewer) : null,
    },
    guestbook: {
      roomId: profile.id,
      writer: !isOwner && canWrite ? toDisplayName(viewer) : null,
      canManage: isOwner && canWrite,
      canReport: canWrite,
      initial: notes,
      unreadCount: unreadGuestbookCount,
    },
    calendarSentence: sentence ?? undefined,
    canSetReadingGoal: isOwner && canWrite,
    canCompleteDeskBook: isOwner && canWrite,
  };

  return (
    <main className='bg-background'>
      <Suspense fallback={null}>
        <SignupTracker />
      </Suspense>
      {isOwner && canWrite && <PendingShelfClaimer />}
      {isOwner ? (
        <PersonalGrowingLibrary
          key={`${user.id}:${typeof source === 'string' ? source : ''}`}
          savedStyle={appearance.style}
          canPreviewGrowth={isAdminEmail(user.email, getAdminEmails())}
          canEditAvatar={canWrite}
          onSaveSettings={saveRoomSettingsAction}
          openDecorOnLoad={decor === '1' || isRoomResultSource(source)}
          room={room}
        />
      ) : (
        <GrowingLibraryPreview
          key={`${profile.id}:${user.id}`}
          {...room}
          visitorView
        />
      )}
    </main>
  );
};

export default GrowingLibraryRoomPage;

export const metadata: Metadata = {
  title: '자라는 서재 | page0127.',
  robots: { index: false, follow: true },
};
