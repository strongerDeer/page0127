import Link from 'next/link';

import { cn } from '@repo/ui';

import {
  nameInitials,
  profileHref,
  toDisplayName,
} from '@/entities/profile/model/displayName';

import { ReaderPhoto } from './ReaderPhoto';

import type { ReaderEntry } from '../model/bookReaders';

// 처음부터 펼쳐 보여 줄 리더 수 — 나머지는 "N명 더 보기"로 접는다
const SHOWN_READERS = 5;

const STATUS_LABEL: Record<ReaderEntry['status'], string> = {
  completed: '완독',
  reading: '읽는 중',
};

const LIFE_BOOK_RIM_BLUE =
  'color-mix(in srgb, var(--primary) 70%, var(--blue-700))';
const LIFE_BOOK_RIM =
  'linear-gradient(var(--accent), var(--accent)) padding-box, ' +
  `conic-gradient(${LIFE_BOOK_RIM_BLUE} 0% 24%, var(--blue-400) 34%, var(--blue-300) 42%, ` +
  `var(--blue-400) 49%, ${LIFE_BOOK_RIM_BLUE} 57% 67%, var(--blue-400) 76%, ` +
  `var(--blue-300) 83%, var(--blue-400) 90%, ${LIFE_BOOK_RIM_BLUE} 98%) border-box`;

type ReaderItemProps = ReaderEntry & {
  compact?: boolean;
};

const ReaderItem = ({
  profile,
  status,
  bookId,
  isLifeBook,
  compact = false,
}: ReaderItemProps) => {
  const name = toDisplayName(profile);
  const profilePath = profileHref(profile.username);
  const href =
    profilePath && bookId
      ? `${profilePath}/${encodeURIComponent(bookId)}`
      : null;
  const className = compact
    ? 'flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary'
    : 'flex items-center gap-3 rounded-lg py-1.5 transition-colors hover:bg-sunken focus-visible:outline-2 focus-visible:outline-primary';
  const avatarBorder = isLifeBook
    ? 'border-2 border-transparent'
    : cn(
        'outline-1 -outline-offset-1 outline-line',
        compact && 'border-2 border-background'
      );
  const item = (
    <>
      <span
        aria-hidden='true'
        title={isLifeBook ? '인생책' : undefined}
        style={isLifeBook ? { background: LIFE_BOOK_RIM } : undefined}
        className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent text-xs text-accent-foreground ${compact ? 'size-9' : 'size-8'} ${avatarBorder}`}
      >
        {nameInitials(name, 2)}
        {profile.photo_url && <ReaderPhoto src={profile.photo_url} />}
      </span>
      <span
        className={
          compact
            ? 'sr-only'
            : 'min-w-0 flex-1 truncate text-sm text-text-strong'
        }
      >
        {name}
      </span>
      {!compact && (
        <span
          className={
            status === 'completed'
              ? 'shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground'
              : 'shrink-0 rounded-full bg-sunken px-2 py-0.5 text-xs font-medium text-text-subtle'
          }
        >
          {STATUS_LABEL[status]}
        </span>
      )}
    </>
  );

  return (
    <li className={compact ? 'relative focus-within:z-10' : undefined}>
      {href ? (
        <Link href={href} prefetch={false} className={className}>
          {item}
          <span className='sr-only'>
            {' · 이 책 독서 기록'}
            {compact && ` · ${STATUS_LABEL[status]}`}
            {isLifeBook && ' · 인생책'}
          </span>
        </Link>
      ) : (
        <span className={className}>
          {item}
          {isLifeBook && <span className='sr-only'>인생책</span>}
        </span>
      )}
    </li>
  );
};

/**
 * "이 책을 읽은 리더" — 그리기만 한다 (데이터는 api/getBookReaders).
 *
 * 책 정보 페이지는 CDN 에 캐시되므로 서버는 "몇 명"만 그리고(items 빈 배열),
 * 로그인한 브라우저가 이어진 리더 얼굴을 받아 같은 컴포넌트로 다시 그린다(BookInfoPersonal).
 */
type ReaderProfilesProps = {
  /** 얼굴로 그릴 리더 (나·팔로잉·팔로워) */
  items: ReaderEntry[];
  /** 이 책을 읽은 공개 리더 수 */
  total: number;
  isLoggedIn: boolean;
};

export const ReaderProfiles = ({
  items,
  total,
  isLoggedIn,
}: ReaderProfilesProps) => {
  if (total === 0) return null;

  const shown = items.slice(0, SHOWN_READERS);
  const folded = items.slice(SHOWN_READERS);
  // 목록에 얼굴이 없는 사람(모르는 사람 + MAX_READERS 초과분)은 숫자로만 알린다
  const others = total - items.length;
  const othersText =
    items.length > 0
      ? `외 ${others}명이 더 읽었어요`
      : `${others}명이 읽었어요`;

  return (
    <>
      {items.length > 0 && (
        <section
          aria-label='이 책을 읽은 리더'
          className='relative col-start-3 row-start-1 justify-self-end md:hidden'
        >
          <div className='flex flex-col -space-y-3'>
            <ul className='flex flex-col -space-y-3'>
              {shown.map((reader) => (
                <ReaderItem key={reader.profile.id} {...reader} compact />
              ))}
            </ul>
            {folded.length > 0 && (
              <details>
                <summary className='relative flex size-11 cursor-pointer list-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden'>
                  <span
                    aria-hidden='true'
                    className='grid size-9 place-items-center rounded-full border-2 border-background bg-sunken text-xs font-semibold tabular-nums text-text-subtle'
                  >
                    +{folded.length}
                  </span>
                  <span className='sr-only'>{folded.length}명 더 보기</span>
                </summary>
                <ul className='absolute top-full right-0 z-20 mt-1 max-h-56 w-[min(16rem,calc(100vw_-_3rem))] space-y-1 overflow-auto overscroll-contain rounded-xl border border-line bg-card p-2 shadow-md'>
                  {folded.map((reader) => (
                    <ReaderItem key={reader.profile.id} {...reader} />
                  ))}
                </ul>
              </details>
            )}
          </div>
        </section>
      )}
      <section
        aria-labelledby='book-readers-title'
        className='mt-6 hidden space-y-3 border-t pt-4 md:block'
      >
        <h2 id='book-readers-title' className='text-lg font-medium'>
          이 책을 읽은 리더 <span className='text-text-subtle'>{total}명</span>
        </h2>

        {shown.length > 0 && (
          <ul className='space-y-1'>
            {shown.map((reader) => (
              <ReaderItem key={reader.profile.id} {...reader} />
            ))}
          </ul>
        )}

        {/* JS 없이 동작하는 접기 — 상태를 들이지 않는다 */}
        {folded.length > 0 && (
          <details>
            <summary className='cursor-pointer text-sm text-text-subtle hover:text-text-strong'>
              {folded.length}명 더 보기
            </summary>
            <ul className='mt-1 space-y-1'>
              {folded.map((reader) => (
                <ReaderItem key={reader.profile.id} {...reader} />
              ))}
            </ul>
          </details>
        )}

        {others > 0 && (
          <div className='text-sm text-text-subtle'>
            <p>{othersText}</p>
            {/* 왜 이름이 없는지 한 줄로 알린다. 손님·로그인 모두 비슷한 길이의 한 줄을 둔다 —
              손님에게만 붙이면 로그인 확인 뒤 줄이 사라지며 아래 링크가 당겨진다(2026-12-07 CLS) */}
            <p>
              {isLoggedIn
                ? '팔로우하는 리더는 얼굴로 보여요'
                : '로그인하면 팔로우하는 리더가 보여요'}
            </p>
          </div>
        )}

        {/* 책에서 만난 리더 → 더 많은 리더로.
          리더 검색(/search)은 로그인 전용이라 비회원은 로그인에 튕긴다(2026-11-29 면접관 동선 점검 1번)
          → 비회원에게는 로그인 없이 열리는 제작자 서재를 보여 준다 */}
        {isLoggedIn ? (
          <Link
            href='/search'
            className='inline-block text-sm text-primary hover:underline'
          >
            다른 리더 둘러보기 →
          </Link>
        ) : (
          <Link
            href='/stronger_khj'
            className='inline-block text-sm text-primary hover:underline'
          >
            제작자 서재 구경하기 →
          </Link>
        )}
      </section>
    </>
  );
};
