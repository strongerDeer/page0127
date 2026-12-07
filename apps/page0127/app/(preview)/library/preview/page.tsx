import Link from 'next/link';
import { notFound } from 'next/navigation';

import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import { dedupeReadings, mergeByCompletedDate } from '@/entities/book';
import { getMaskedPrivateBooks } from '@/entities/book/api/getMaskedPrivateBooks';
import { getProfile } from '@/entities/profile/api/getProfile';
import { getProfileByUsername } from '@/entities/profile/api/getProfileByUsername';
import { toDisplayName } from '@/entities/profile/model/displayName';

import {
  compareShelfOrder,
  GrowingLibraryPreview,
  isRainySeason,
  newYearOf,
  seasonOfMonth,
  seoulMinutes,
  seoulMonth,
  seoulMonthDay,
  seoulYear,
  toShareCardInfo,
  toShelfBook,
} from '@/features/growing-library';

import { getLibraryBooks } from '@/widgets/public-library/api/getLibraryBooks';

import type { Metadata } from 'next';

type PageProps = {
  searchParams: Promise<{ u?: string | string[] }>;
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
  const { u } = await searchParams;
  const username = typeof u === 'string' ? u.trim() : '';

  const profile = username
    ? await getProfileByUsername(username)
    : await getProfile(admin.id);
  if (!profile) notFound();

  const isOwnLibrary = profile.id === admin.id;
  const [books, maskedBooks] = await Promise.all([
    getLibraryBooks(profile.id, !isOwnLibrary),
    isOwnLibrary ? Promise.resolve([]) : getMaskedPrivateBooks(profile.id),
  ]);

  const completed = dedupeReadings(
    mergeByCompletedDate(books, maskedBooks).filter(
      (book) => book.status === 'completed'
    )
  );
  const shelfBooks = [...completed].sort(compareShelfOrder).map(toShelfBook);
  // 책상 위: 읽는 중 — 가장 최근에 시작한 책을 펼쳐 두고 나머지는 쌓는다.
  // 책상 옆: 읽고 싶어요 — 오래 담아 둔 책이 아래, 최근에 담은 책이 맨 위.
  const reading = books
    .filter((book) => book.status === 'reading')
    .sort((a, b) =>
      (b.start_date ?? b.created_at).localeCompare(a.start_date ?? a.created_at)
    )
    .map(toShelfBook);
  const wanted = books
    .filter((book) => book.status === 'want_to_read')
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(toShelfBook);

  return (
    <main className='min-h-screen bg-background'>
      <header className='mx-auto w-full max-w-[880px] px-4 pb-3 pt-5'>
        <span className='block font-serif text-[15px] font-semibold text-text-subtle'>
          page0127.
        </span>
        <h1 className='text-2xl font-bold tracking-tight text-text-strong'>
          자라는 서재 미리보기
        </h1>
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
      </header>
      <GrowingLibraryPreview
        books={shelfBooks}
        ownerName={toDisplayName(profile)}
        visitorView={!isOwnLibrary}
        initialMinutes={seoulMinutes(new Date())}
        initialSeason={seasonOfMonth(seoulMonth(new Date()))}
        initialNewYear={newYearOf(new Date())}
        initialDate={seoulMonthDay(new Date())}
        initialRainy={isRainySeason(
          seoulMonthDay(new Date()).month,
          seoulMonthDay(new Date()).day
        )}
        profilePhoto={profile.photo_url ?? null}
        deskBooks={{ reading, wanted }}
        card={toShareCardInfo(
          toDisplayName(profile),
          completed,
          seoulYear(new Date())
        )}
      />
    </main>
  );
};

export default GrowingLibraryPreviewPage;

export const metadata: Metadata = {
  title: '자라는 서재 미리보기 | page0127.',
  robots: { index: false, follow: false },
};
