import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ChevronLeft } from 'lucide-react';

import { createClient } from '@/shared/config/supabase/server';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { coverPageRobots } from '@/shared/lib/seo/coverImageRobots';
import { buildShareMetadata } from '@/shared/lib/seo/shareMetadata';

import { getPublicProfileByUsername } from '@/entities/profile/api/getPublicProfileByUsername';
import { toDisplayName } from '@/entities/profile/model/displayName';
import {
  CHEER_FRIEND_LINE,
  CHEER_YEAR,
  findCheerSentence,
  FRIEND_CHEER_PARAM,
  toCheerLine,
} from '@/entities/year-cheer';
import { getYearCheer } from '@/entities/year-cheer/server';

import { CheerScene } from '@/features/year-cheer';
import { getCheerBookCount } from '@/features/year-cheer/server';

import type { Metadata } from 'next';

type PageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * 주소의 ?g= → 친구 몫 문장. 없거나 목록에 없는 id 면 undefined(그때는 주인 카드를 보여 준다).
 * 배열(?g=a&g=b)은 받지 않는다.
 */
const readFriendSentence = (
  searchParams: Record<string, string | string[] | undefined>
) => {
  const id = searchParams[FRIEND_CHEER_PARAM];
  return typeof id === 'string' ? findCheerSentence(id) : undefined;
};

/**
 * 링크 미리보기 제목 — 친구가 카톡으로 받았을 때 보인다.
 * 검색에는 올리지 않는다(사람마다 하나씩 생기는 얇은 페이지).
 */
export const generateMetadata = async ({
  params,
  searchParams,
}: PageProps): Promise<Metadata> => {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  const profile = await getPublicProfileByUsername(username);
  const name = profile ? toDisplayName(profile) : '';
  // 친구에게 보낸 링크(?g=)는 "OO님이 보낸" — 미리보기 그림(opengraph-image)은 이름·문장이 없어 그대로 쓴다
  const isGift = Boolean(readFriendSentence(query));
  const title = !profile
    ? `${CHEER_YEAR} 연말 응원 | page0127.`
    : isGift
      ? `${name}님이 보낸 ${CHEER_YEAR} 응원 | page0127.`
      : `${name}님에게 온 ${CHEER_YEAR} 응원 | page0127.`;
  const description = isGift
    ? `${name}님이 ${CHEER_YEAR}년을 보낸 당신에게 응원 문장을 보냈어요.`
    : `${CHEER_YEAR}년을 보낸 ${name}님에게 도착한 응원 문장 선물이에요.`;
  return {
    title,
    description,
    robots: coverPageRobots({ index: false, follow: false }),
    // og:title·그림이 홈·책장 것을 물려받지 않게 — 그림은 같은 폴더 opengraph-image.tsx
    ...buildShareMetadata({ path: `/${username}/cheer`, title, description }),
  };
};

/**
 * 연말 응원 카드 (Server Component) — /아이디/cheer
 *
 * 한 주소를 주인과 친구가 같이 쓴다(HJ 2026-11-27, 3번 B "내 카드 그대로"):
 *  - 주인: 리본을 풀어 문장을 받는다(처음 한 번 저장) → 응원 카드 이미지 저장 · 친구에게 보내기
 *  - 친구(비회원 포함): 주인이 받은 카드를 그대로 본다 → 나도 서재 만들기 / 내 응원 받으러 가기
 *  - 친구 + ?g=문장id(HJ 2026-12-01 B안): 주인이 "친구에게 응원 보내기"로 보낸 **친구 몫** 카드.
 *    제목 "OO님이 보낸 응원", 첫 줄은 기록 없는 공용 문장, 리본을 풀면 g 문장. 주인이 상자를 안 열었어도 열린다.
 *    주인이 자기 ?g= 링크를 열면 주인 화면 그대로(내 카드·공유 버튼).
 *
 * 문장·권수는 둘 다 공개 범위로 읽는다(getYearCheer·getCheerBookCount 는 anon) —
 * 주인 화면과 친구 화면, 스토리 이미지가 같은 카드를 그리게 하려고.
 */
const CheerPage = async ({ params, searchParams }: PageProps) => {
  const [{ username }, query] = await Promise.all([params, searchParams]);

  const [profile, user] = await Promise.all([
    getPublicProfileByUsername(username),
    getCurrentUser(),
  ]);
  if (!profile) notFound();

  const isOwner = user?.id === profile.id;
  const friendSentence = isOwner ? undefined : readFriendSentence(query);

  const [cheer, books, viewerUsername] = await Promise.all([
    getYearCheer(profile.id, CHEER_YEAR),
    getCheerBookCount(profile.id, CHEER_YEAR),
    // 친구가 로그인해 있으면 "내 응원 받으러 가기"를 내 주소로 보낸다
    user && !isOwner
      ? createClient().then(async (supabase) => {
          const { data } = await supabase
            .from('profiles')
            .select('username')
            .eq('id', user.id)
            .maybeSingle<{ username: string | null }>();
          return data?.username ?? null;
        })
      : Promise.resolve(null),
  ]);

  return (
    <div className='mx-auto flex w-full max-w-[460px] flex-col gap-4 px-4 pb-16 pt-4'>
      <Link
        href={`/${username}`}
        className='inline-flex items-center gap-1 self-start text-sm text-text-subtle hover:text-text-strong'
      >
        <ChevronLeft aria-hidden='true' className='size-4' />
        {isOwner ? '내 서재로' : `${toDisplayName(profile)}님 서재 구경하기`}
      </Link>
      <CheerScene
        name={toDisplayName(profile)}
        username={username}
        isOwner={isOwner}
        viewerUsername={viewerUsername}
        firstLine={friendSentence ? CHEER_FRIEND_LINE : toCheerLine(books)}
        initialSentence={friendSentence ?? cheer?.sentence ?? null}
        isGift={Boolean(friendSentence)}
      />
    </div>
  );
};

export default CheerPage;
