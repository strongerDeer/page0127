/**
 * 자라는 서재 한 화면 — 내 방(/library/room)과 남의 방(/아이디/room)이 같이 쓴다.
 *
 * 누가 보느냐(viewer)만 다르고 그리는 방법은 같다. 페이지는 "누구 방을 누가 보는가"만
 * 정하고(로그인·주소 규칙), 데이터 모으기와 비공개 가리기는 전부 여기서 한다.
 * viewer=null 이 비로그인 방문자 — 공개 책·공개 쪽지만, 쓰기 버튼은 없다.
 */
import { Suspense } from 'react';

import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { createClient } from '@/shared/config/supabase/server';
import { getAdminEmails, isAdminEmail } from '@/shared/lib/admin/config';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { getPrivateCompletedBookRows } from '@/entities/book/api/getMaskedPrivateBooks';
import { getFollowSnapshot } from '@/entities/follow/api/getFollowSnapshot';
import { getReadingGoals } from '@/entities/profile/api/getReadingGoals';
import { toDisplayName } from '@/entities/profile/model/displayName';
import { getPublicTasteHistory } from '@/entities/taste-analysis/api/getPublicTasteHistory';
import { getPublicTasteTestResult } from '@/entities/taste-test/server';

import { getBadgeActivity } from '@/features/badge/api/getBadgeActivity';
import { getSealedBadges } from '@/features/badge/api/getSealedBadges';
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
import { getRoomSnapshot } from '@/features/growing-library/api/getRoomSnapshot';
import { getShelfBookDimensions } from '@/features/growing-library/api/getShelfBookDimensions';
import { verifyRoomExport } from '@/features/growing-library/api/verifyRoomExport';
import { exportRoomBadges, recentRoomBadges } from '@/features/growing-library/model/roomBadge';
import { eligibleRoomDecor } from '@/features/growing-library/model/roomDecor';
import {
  DESK_STACK_MAX,
  FLOOR_STACK_MAX,
  recentShelfBooks,
} from '@/features/growing-library/model/roomGrowthLayout';
import { publicRoomPath } from '@/features/growing-library/model/roomPath';
import { isRoomResultSource } from '@/features/growing-library/model/roomPersonalityResult';
import { roomReadingData } from '@/features/growing-library/model/roomReadingData';
import { toRoomShelfBooks } from '@/features/growing-library/model/roomSeriesOrder';
import { PersonalGrowingLibrary } from '@/features/growing-library/ui/PersonalGrowingLibrary';
import { RoomBooksError } from '@/features/growing-library/ui/RoomBooksError';
import { SignupTracker } from '@/features/onboarding';
import { PendingShelfClaimer } from '@/features/shelf-preview/ui/PendingShelfClaimer';

import { getLibraryBooks } from '@/widgets/public-library/api/getLibraryBooks';
import { toReaderCard } from '@/widgets/public-library/model/readerCard';

import { saveRoomSettingsAction } from '../library/room/actions';
import { saveRoomSnapshotAction } from '../library/room/snapshotActions';

import type { Profile } from '@/entities/profile/types';
import type { cityWindowPlace } from '@/features/growing-library/config/backgrounds';
import type { User } from '@supabase/supabase-js';



type Props = {
  viewer: User | null;
  viewerProfile: Profile | null;
  profile: Profile;
  source?: string | string[];
  decor?: string | string[];
  placedBook?: string | string[];
  firstBook?: string | string[];
  windowCity: ReturnType<typeof cityWindowPlace>;
};

export const RoomScreen = async ({
  viewer,
  viewerProfile,
  profile,
  source,
  decor,
  placedBook,
  firstBook,
  windowCity,
}: Props) => {
  const username = profile.username;
  if (!username) notFound();
  const supabase = await createClient();
  const isOwner = viewer !== null && profile.id === viewer.id;
  // 비로그인은 읽기만. 체험 계정도 읽기 전용이다.
  const canWrite = viewer !== null && !isDemoUser(viewer);
  // 방명록 이름·쪽지 쓰기는 아이디까지 만든 회원만
  const viewerName =
    viewerProfile?.username && viewerProfile.onboarded_at ? toDisplayName(viewerProfile) : null;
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
    snapshot,
  ] = await Promise.all([
    getLibraryBooks(profile.id, !isOwner),
    isOwner ? Promise.resolve([]) : getPrivateCompletedBookRows(profile.id),
    isOwner
      ? getRoomPersonalityResult(supabase, profile.id, 'test')
      : Promise.resolve(null),
    getGuestbookPage(profile.id, viewer?.id ?? null),
    viewer ? getCalendarSentence(supabase, viewer.id, now) : Promise.resolve(null),
    getPublishedRoomAppearance(profile.id, isOwner ? supabase : undefined),
    getPublicTasteHistory(profile.id),
    getFollowSnapshot(supabase, profile.id, null),
    isOwner ? getReadingGoals(profile.id) : [],
    isOwner ? null : getPublicTasteTestResult(profile.id),
    getBadgeActivity(profile.id),
    isOwner && canWrite ? getGuestbookUnreadCount(supabase, profile.id) : null,
    isOwner && canWrite ? getRoomSnapshot(profile.id) : null,
  ]);
  if (books === null) return <RoomBooksError />;

  const reading = books
    .filter((book) => book.status === 'reading' && (isOwner || book.is_public))
    .sort((a, b) =>
      (b.start_date ?? b.created_at).localeCompare(a.start_date ?? a.created_at)
    );
  const ownerName = toDisplayName(profile);
  const badgeInput = {
    readingGoal: profile.reading_goal,
    firstTasteAnalysisAt: tasteHistory.at(-1)?.created_at ?? null,
    activity: badgeActivity,
  };
  const date = seoulMonthDay(now);
  const year = seoulYear(now);
  const { completed, card, publicCompleted, publicShelf, statistics, wanted } = roomReadingData({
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
  const [dimensions, sealedBadges] = await Promise.all([
    getShelfBookDimensions(supabase, [
      ...recentShelfBooks(completed),
      ...recentShelfBooks(publicCompleted),
      ...reading.slice(0, DESK_STACK_MAX),
      ...wanted.slice(0, FLOOR_STACK_MAX),
    ]),
    // 비공개 책으로 받은 배지 — 방문자에게는 책 정보를 지워서 준다
    isOwner
      ? undefined
      : getSealedBadges(profile.id, books, profile.reading_goal ?? null),
  ]);
  const sizeOf = (isbn: string | null) => dimensions.get(isbn ?? '');
  // 브라우저 너비가 확인되기 전의 첫 이미지 요청만 결정한다.
  const requestHeaders = await headers();
  const room = {
    initialMobile: requestHeaders.get('sec-ch-ua-mobile') === '?1' ||
      /iPhone|iPod|Android.+Mobile/i.test(requestHeaders.get('user-agent') ?? ''),
    verifyExport: isOwner ? verifyRoomExport.bind(null, profile.id) : undefined,
    // 서재 카드용 내 방 사진 — 주인이 들어왔을 때만 찍는다(HJ 12/24)
    roomSnapshot: snapshot ? { key: snapshot.key, save: saveRoomSnapshotAction } : undefined,
    ownerName,
    books: toRoomShelfBooks(completed, dimensions),
    publicBooks: toRoomShelfBooks(publicCompleted, dimensions),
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
    deskBadges: recentRoomBadges({ ...badgeInput, books }, sealedBadges),
    exportBadges: isOwner ? exportRoomBadges({ ...badgeInput, books: publicCompleted }) : undefined,
    presentation: {
      username,
      bio: profile.bio,
      profileEditHref: isOwner && canWrite ? '/settings' : undefined,
      profileHref: `/${encodeURIComponent(username)}`,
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
      visitorName: !isOwner ? viewerName : null,
    },
    guestbook: {
      roomId: profile.id,
      writer: !isOwner && canWrite ? viewerName : null,
      canManage: isOwner && canWrite,
      canReport: canWrite,
      loginHref: viewer
        ? undefined
        : `/login?redirect=${encodeURIComponent(publicRoomPath(username))}`,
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
          key={`${profile.id}:${typeof source === 'string' ? source : ''}`}
          savedStyle={appearance.style}
          canPreviewGrowth={isAdminEmail(viewer?.email, getAdminEmails())}
          canEditAvatar={canWrite}
          onSaveSettings={saveRoomSettingsAction}
          openDecorOnLoad={decor === '1' || isRoomResultSource(source)}
          room={room}
        />
      ) : (
        <GrowingLibraryPreview
          key={`${profile.id}:${viewer?.id ?? 'guest'}`}
          {...room}
          visitorView
        />
      )}
    </main>
  );
};

