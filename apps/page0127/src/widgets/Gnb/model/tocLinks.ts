/**
 * ☰ "목차" 메뉴의 항목 — 순수 함수로 떼어 두어 테스트하기 쉽게 한다.
 *
 * 역할 분담 (2026-11-26 HJ, PC = 폰):
 * - 메뉴 네 칸(PC 상단 글자·폰 하단 탭): 내 서재·라운지·전체 도서·책 이야기
 * - 내 서재에 딸린 곳(문장 서랍·주간 회상·배지·AI 취향 분석·설정): PC 프로필 메뉴 / 폰 목차 맨 위
 *   PC 는 "나에 관한 것은 머리글 동그라미"로 통일 — 단독 페이지(/sentence·/typing)도 PC 목차엔 넣지 않는다(2026-11-29 HJ)
 * - 목차: 하루 한 번(오늘의 문장·온라인 필사)과 잘 안 가는 곳(소개·공지·문의). PC 에도 ☰ 가 있다.
 *
 * 메뉴 네 칸(main)은 PC ☰ 엔 늘 넣는다 — 머리글 글자 메뉴와 겹쳐도 ☰ 가 어느 페이지든 같은 목록이게(2026-12-01 HJ B안).
 * 폰은 하단 탭이 같은 일을 해서, 탭이 없는 곳(비로그인·단독 페이지)에서만 보인다.
 */
import { getMyLibraryLinks } from '@/entities/profile/model/myLibraryLinks';
import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';

import type { MyLibraryLinkKey } from '@/entities/profile/model/myLibraryLinks';

/** 목차 줄 앞 아이콘 — 그림은 TocMenu 가 고른다(모델엔 React 를 두지 않는다) */
export type TocIcon =
  | MyLibraryLinkKey
  | 'settings'
  | 'notifications'
  | 'lounge'
  | 'allBooks'
  | 'stories'
  | 'sentence'
  | 'bookCalendar'
  | 'typing'
  | 'tasteTest'
  | 'readerBingo'
  | 'about'
  | 'updates'
  | 'contact';

export type TocLink = {
  href: string;
  label: string;
  /** 줄 앞 아이콘(2026-11-26 HJ: 폰에도 PC 프로필 메뉴처럼 아이콘) */
  icon?: TocIcon;
  /**
   * true 면 Next Link 대신 일반 a 로 페이지를 새로 불러온다.
   * /sentence 는 서재 배너용 가로채기 라우트(@modal/(.)sentence)가 Link 이동을 모달로 바꾸는데,
   * 메뉴는 "그곳으로 가기"라 페이지로 보낸다(2026-11-26 HJ A안). 가로채기는 소프트 내비게이션에서만 일어난다.
   */
  fullPageLoad?: boolean;
  /**
   * true 면 PC 에서만 보인다. 단독 페이지의 "내 서재" 줄 — 폰은 목차 맨 위 이름 줄이 내 서재로 가서
   * 같은 곳이 두 번 나오지 않게 뺀다(2026-11-29 HJ, 목차 줄이기).
   */
  pcOnly?: boolean;
};

/**
 * 눌러서 가는 곳이 아니라 아래 줄을 묶는 이름 — "온라인 필사" 아래 작품들(2026-12-01 HJ).
 * 작품마다 페이지가 따로라 묶음 자체엔 주소가 없다. 아래 줄은 내 서재 2뎁스처럼 들여 그린다.
 */
export type TocLinkGroup = {
  label: string;
  icon?: TocIcon;
  children: TocLink[];
};

export type TocEntry = TocLink | TocLinkGroup;

export const isTocLinkGroup = (entry: TocEntry): entry is TocLinkGroup =>
  'children' in entry;

/** 묶음을 풀어 실제 링크만 — 테스트·중복 검사용 */
export const flattenTocEntries = (entries: TocEntry[]): TocLink[] =>
  entries.flatMap((e) => (isTocLinkGroup(e) ? e.children : [e]));

export type TocGroups = {
  /**
   * 로그인했을 때만 — 내 서재에 딸린 곳(폰 목차 맨 위만. PC 는 어느 페이지든 머리글 프로필 메뉴가 같은 일을 한다).
   * 서재의 2뎁스라 이름 줄(=내 서재) 아래 들여쓰고 작게 그린다(2026-11-30 HJ B안).
   */
  account: TocLink[];
  /**
   * 메뉴 네 칸 + 책 달력(비로그인은 전체 도서·책 이야기·책 달력) — 늘 들어 있다.
   * - PC: 어느 페이지든 ☰ 맨 위(2026-12-01 HJ B안: ☰ 내용이 페이지마다 바뀌어 헷갈렸다)
   * - 폰: 하단 탭이 없는 곳(비로그인·단독 페이지)에서만 보인다 — TocMenu 의 mainVisibility
   */
  main: TocLink[];
  /**
   * 누구에게나 — 하루 한 번 하는 놀이(오늘의 문장·온라인 필사).
   * 폰 로그인 목차에선 내 서재(이름 줄)와 같은 1뎁스로 바로 아래 둔다(2026-11-30 HJ B안).
   */
  daily: TocEntry[];
  /** 작게 — 자주 안 가지만 찾을 수 있어야 하는 곳 */
  sub: TocLink[];
};

type GetTocGroupsParams = {
  isLoggedIn: boolean;
  /** 로그인한 사람의 아이디 — 문장 서랍(/{username}/quotes) 같은 주소에 쓴다 */
  username?: string | null;
};

/** 메뉴 네 칸(navItems 와 같은 순서) — 목차 맨 위(PC 는 늘, 폰은 하단 탭이 없는 곳) */
const getMenuLinks = (
  isLoggedIn: boolean,
  username: string | null
): TocLink[] => {
  const browse: TocLink[] = [
    { href: '/books/all', label: '전체 도서', icon: 'allBooks' },
    { href: '/blog', label: '책 이야기', icon: 'stories' },
    // 개인 놀이보다 모두가 보는 정보라 전체 도서·책 이야기 묶음 끝(2026-12-05 HJ)
    { href: '/book-calendar', label: '책 달력', icon: 'bookCalendar' },
  ];
  // 비로그인은 '내 서재'가 없다 → 그 자리에 공식 서재(/page0127)를 '서재'로(2026-12-05 HJ)
  if (!isLoggedIn) {
    return [
      { href: `/${OFFICIAL_USERNAME}`, label: '서재', icon: 'library' },
      ...browse,
    ];
  }
  return [
    // 아이디를 아직 모르면(가입 직후) 내 서재 주소를 만들 수 없다 → 뺀다
    ...(username
      ? [
          {
            href: `/${username}`,
            label: '내 서재',
            icon: 'library' as const,
            // 폰은 목차 맨 위 이름 줄이 내 서재로 간다 → PC 에서만
            pcOnly: true,
          },
        ]
      : []),
    { href: '/feed', label: '라운지', icon: 'lounge' },
    ...browse,
  ];
};

export const getTocGroups = ({
  isLoggedIn,
  username = null,
}: GetTocGroupsParams): TocGroups => ({
  // 내 서재는 폰 하단 탭 첫 칸이라 빼고, 나머지는 PC 프로필 메뉴와 같은 목록
  account: isLoggedIn
    ? [
        ...getMyLibraryLinks(username)
          .filter((link) => link.key !== 'library')
          .map(({ key, href, label }) => ({ href, label, icon: key })),
        { href: '/notifications', label: '알림', icon: 'notifications' },
        { href: '/settings', label: '설정', icon: 'settings' },
      ]
    : [],
  // PC ☰ 는 어느 페이지든 같은 목록(2026-12-01 HJ B안) — 머리글 글자 메뉴와 겹쳐도 네 칸을 늘 넣는다.
  // 폰에 보일지는 TocMenu 가 정한다(로그인 폰 보통 화면은 하단 탭이 같은 일을 해서 숨김).
  main: getMenuLinks(isLoggedIn, username),
  daily: [
    {
      // 1분짜리 놀이라 오늘의 문장·필사와 같은 묶음(2026-12-04 HJ A안). 맨 위(2026-12-05 HJ 순서: 성향 테스트→빙고→문장→필사, 책 달력은 메뉴 묶음으로). from=toc 로 메뉴 유입을 따로 센다
      href: '/taste-test?from=toc',
      label: '독서 성향 테스트',
      icon: 'tasteTest',
    },
    { href: '/book-bingo?from=toc', label: '독서인 빙고', icon: 'readerBingo' },
    {
      href: '/sentence',
      label: '오늘의 문장 뽑기',
      icon: 'sentence',
      fullPageLoad: true,
    },
    {
      // "온라인 필사"가 앞에 와야 오늘의 문장 뽑기와 같은 높이의 놀이로 읽힌다(2026-11-30 HJ)
      // 작품이 둘이 되어 1뎁스 '온라인 필사' 아래 작품을 2뎁스로 묶는다(2026-12-01 HJ).
      // 작품이 늘면 여기와 필사 페이지 아래 '다른 작품' 카드(features/typing TypingOtherWorks)에 한 줄씩
      label: '온라인 필사',
      icon: 'typing',
      children: [
        { href: '/typing/little-prince', label: '어린 왕자' },
        { href: '/typing/christmas-carol', label: '크리스마스 캐럴' },
      ],
    },
  ],
  // 서비스 소개·공지·문의는 "잘 안 보여도 되는 곳"(2026-11-26 HJ) — 작은 글씨로 맨 아래
  sub: [
    { href: '/about', label: '서비스 소개', icon: 'about' },
    { href: '/updates', label: '공지·업데이트', icon: 'updates' },
    { href: '/contact', label: '문의', icon: 'contact' },
  ],
});

/**
 * 지금 페이지인가.
 * - /books/all, /blog 처럼 아래에 상세가 있는 곳은 하위 경로(/blog/글)도 같은 칸으로 본다.
 * - 내 서재(/{username})는 정확히 일치할 때만 — 하위(/{username}/{bookId})는 책 상세라 다르다.
 *   하단 탭바(navItems.isNavItemActive)와 같은 규칙이다.
 */
export const isTocLinkActive = (
  pathname: string,
  link: TocLink,
  username: string | null
): boolean => {
  if (username && link.href === `/${username}`) {
    return pathname === link.href;
  }
  // 주소 뒤 ?from= 같은 꼬리는 지금 페이지 판단에서 뺀다(/taste-test?from=toc → /taste-test)
  const path = link.href.split('?')[0];
  return pathname === path || pathname.startsWith(`${path}/`);
};
