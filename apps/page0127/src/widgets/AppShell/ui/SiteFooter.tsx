import Link from 'next/link';

import { cn } from '@repo/ui';
import { ArrowUp } from 'lucide-react';

import { INSTAGRAM_URL, YOUTUBE_URL } from '@/shared/config/social';

/**
 * 사이트 공통 푸터 — 모바일 둘러보기에서는 본문의 서비스 메뉴로 대체한다.
 *
 * 로그인 전 화면에만 두면 안 된다. 쓰다가 막힌 사람은 로그인한 상태이고,
 * 그때 문의할 곳이 화면에 없으면 대부분 말없이 떠난다. 개인정보처리방침·
 * 이용약관도 같은 이유로 로그인 후에 닿아야 한다.
 */
// 링크가 9개로 늘어 한 줄이 꽉 차서 묶음 셋으로 나눴다(2026-11-26 HJ A안, 묶음마다 한 줄).
// 개인정보처리방침·이용약관은 법적으로 닿아야 하지만 자주 누르지 않아 맨 아래 © 줄로 내렸다.
const footerGroups = [
  {
    title: '둘러보기',
    links: [
      { href: '/about', label: '서비스 소개' },
      { href: '/books/all', label: '전체 도서' },
      { href: '/blog', label: '책 이야기' },
    ],
  },
  {
    title: '하루 한 번',
    links: [
      // 가로채기 라우트(서재 배너용 모달)를 피해 페이지로 — 메뉴는 그곳으로 가는 길이라(2026-11-26 HJ)
      { href: '/sentence', label: '오늘의 문장', fullPageLoad: true },
      { href: '/typing/little-prince', label: '온라인 필사' },
    ],
  },
  {
    title: '도움말',
    links: [
      { href: '/updates', label: '공지·업데이트' },
      { href: '/contact', label: '문의하기' },
    ],
  },
];

const legalLinks = [
  { href: '/privacy', label: '개인정보처리방침' },
  { href: '/terms', label: '이용약관' },
];

/**
 * 인스타그램 로고 — lucide-react 1.x는 브랜드 아이콘을 빼서 직접 그린다.
 * 장식용이라 aria-hidden, 링크 이름은 옆 글자(sr-only 아님)가 맡는다.
 */
const InstagramIcon = () => (
  <svg
    aria-hidden='true'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth={2}
    strokeLinecap='round'
    strokeLinejoin='round'
    className='size-4'
  >
    <rect x='2' y='2' width='20' height='20' rx='5' />
    <circle cx='12' cy='12' r='4' />
    <circle cx='17.5' cy='6.5' r='0.5' fill='currentColor' />
  </svg>
);

const YouTubeIcon = () => (
  <svg
    aria-hidden='true'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth={2}
    strokeLinecap='round'
    strokeLinejoin='round'
    className='size-4'
  >
    <rect x='2' y='5' width='20' height='14' rx='4' />
    <path d='m10 9 5 3-5 3V9Z' />
  </svg>
);

const socialLinks = [
  { href: INSTAGRAM_URL, label: '인스타그램', Icon: InstagramIcon },
  { href: YOUTUBE_URL, label: '유튜브', Icon: YouTubeIcon },
];

type SiteFooterProps = {
  /** 모바일 하단 탭바에 가리지 않도록 아래 여백을 더할 때 쓴다 */
  className?: string;
};

export const SiteFooter = ({ className }: SiteFooterProps) => {
  return (
    <footer
      className={cn(
        'border-t border-line-soft bg-sunken text-text-subtle',
        className
      )}
    >
      <div className='page-width py-6 sm:py-10'>
        <div className='flex items-center justify-between'>
          <Link
            href='/'
            prefetch={false}
            aria-label='page0127. 홈'
            className='h-6 w-24 bg-primary [mask:url(/brand/page0127-replay-wordmark.svg)_center/contain_no-repeat]'
          />
          <a
            href='#top'
            className='inline-flex min-h-11 items-center gap-1 text-sm hover:text-primary'
          >
            <ArrowUp aria-hidden size={17} />맨 위로
          </a>
        </div>
        <nav
          aria-label='푸터 링크'
          className='my-4 grid grid-cols-3 gap-2 sm:my-5 sm:gap-4 lg:max-w-3xl'
        >
          {footerGroups.map((group) => (
            <div key={group.title}>
              <p className='text-sm font-bold text-text-strong'>
                {group.title}
              </p>
              <ul className='mt-1 flex flex-col gap-x-4 text-[13px] lg:flex-row lg:flex-wrap'>
                {group.links.map((link) => (
                  <li key={link.href}>
                    {'fullPageLoad' in link && link.fullPageLoad ? (
                      <a
                        href={link.href}
                        className='inline-flex min-h-9 items-center hover:text-primary'
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        prefetch={false}
                        className='inline-flex min-h-9 items-center hover:text-primary'
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <p className='text-xs'>
          이상한 점을 발견하면{' '}
          <Link prefetch={false} className='underline' href='/contact'>
            문의
          </Link>
          로 알려 주세요.
        </p>
        <div className='mt-5 flex flex-wrap items-center justify-between gap-x-6 border-t border-line pt-3 text-xs'>
          <nav aria-label='약관' className='flex items-center gap-4'>
            {legalLinks.map((link) => (
              <Link
                href={link.href}
                prefetch={false}
                key={link.href}
                className='inline-flex min-h-11 items-center first:font-bold hover:text-primary'
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className='flex w-full items-center justify-between gap-4 sm:w-auto'>
            <p>© {new Date().getFullYear()} page0127.</p>
            <div className='flex'>
              {socialLinks.map(({ href, label, Icon }) => (
                <a
                  key={href}
                  className='grid size-11 place-items-center hover:text-primary'
                  href={href}
                  target='_blank'
                  rel='noopener noreferrer'
                  aria-label={label}
                >
                  <Icon />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export const DiscoverServiceLinks = () => {
  return (
    <nav
      aria-label='약관 및 소셜 미디어'
      className='flex flex-wrap items-center gap-x-3 text-xs text-text-subtle lg:hidden'
    >
      {legalLinks.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          prefetch={false}
          className='inline-flex min-h-11 items-center hover:underline'
        >
          {label}
        </Link>
      ))}
      {socialLinks.map(({ href, label, Icon }) => (
        <a
          key={href}
          href={href}
          aria-label={label}
          target='_blank'
          rel='noopener noreferrer'
          className='inline-flex h-11 w-8 items-center justify-center hover:text-text-strong'
        >
          <Icon />
        </a>
      ))}
    </nav>
  );
};
