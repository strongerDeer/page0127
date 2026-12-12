'use client';

import { useEffect, useState } from 'react';

import { Button } from '@repo/ui';
import { ArrowRight } from 'lucide-react';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { withAuthEntry } from '@/shared/lib/attribution/authEntry';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

/** 머리 띠(명함·배너)를 이만큼 지나 내려오면 띄운다 — 처음 화면에선 배너가 이미 가입 길을 말한다 */
const SHOW_AFTER_SCROLL_PX = 480;

/** 맨 아래 남색 가입 배너(VisitorSignupBanner) — 같은 말이 두 번 보이지 않게 여기부터는 숨는다 */
const BOTTOM_BANNER_SELECTOR =
  'section[aria-labelledby="visitor-signup-title"]';

/**
 * 공식 서재(/page0127)를 구경하는 비로그인 방문자에게 따라다니는 "나도 이런 서재 만들기"(2026-12-05 HJ A안).
 *
 * 다른 서재엔 고정 바를 쓰지 않는다(책장을 가린다, VisitorCta 주석). 공식 서재는 비로그인 메뉴 '서재'로
 * 들어오는 견본 책장이라 "구경 → 나도"가 이 페이지의 목적 → 여기만 예외로 둔다.
 *
 * - 폰: 화면 아래 얇은 바(문구 + 버튼). PC: 오른쪽 아래 떠 있는 버튼 하나.
 * - 처음 화면·맨 아래 배너가 보일 땐 숨는다. 숨은 동안은 inert(포커스·스크린리더에서 빠짐).
 * - 버튼은 브랜드 색(주 버튼, HJ 12/5).
 */
export const OfficialLibraryStickyCta = () => {
  const [scrolledPast, setScrolledPast] = useState(false);
  const [bannerInView, setBannerInView] = useState(false);

  useEffect(() => {
    const onScroll = () =>
      setScrolledPast(window.scrollY > SHOW_AFTER_SCROLL_PX);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const banner = document.querySelector(BOTTOM_BANNER_SELECTOR);
    const observer = banner
      ? new IntersectionObserver(([entry]) =>
          // 배너를 지나 푸터까지 내려가도(배너가 화면 위로 사라져도) 다시 뜨지 않게
          setBannerInView(
            entry.isIntersecting || entry.boundingClientRect.top < 0
          )
        )
      : null;
    if (banner && observer) observer.observe(banner);

    return () => {
      window.removeEventListener('scroll', onScroll);
      observer?.disconnect();
    };
  }, []);

  const visible = scrolledPast && !bannerInView;

  const link = (
    <IntentPrefetchLink
      href={withAuthEntry('/login', 'official_library_sticky')}
      onClick={() =>
        trackEvent('cta_click', {
          location: 'official_library_sticky',
          label: '나도 이런 서재 만들기',
        })
      }
    >
      나도 이런 서재 만들기
      <ArrowRight aria-hidden className='size-4' />
    </IntentPrefetchLink>
  );

  return (
    <div
      inert={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 motion-reduce:transition-none md:inset-x-auto md:right-6 md:bottom-6 ${
        visible
          ? 'translate-y-0'
          : 'translate-y-[calc(100%+1.5rem)] md:translate-y-[calc(100%+3rem)]'
      }`}
    >
      {/* 폰: 꽉 찬 바 */}
      <div className='flex items-center gap-3 border-t border-line-soft bg-card/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-[0_-8px_24px_rgba(4,30,80,0.12)] backdrop-blur md:hidden'>
        <p className='min-w-0 flex-1 text-sm break-keep text-text-body'>
          이런 서재, 30초면 생겨요
        </p>
        {/* 높이 44px — 엄지로 누르기 좋은 크기(HJ 12/5 "버튼 좀 더 크게") */}
        <Button
          asChild
          className='h-11 shrink-0 px-5 text-[0.9375rem] font-bold'
        >
          {link}
        </Button>
      </div>
      {/* PC: 오른쪽 아래 떠 있는 버튼 */}
      <Button
        asChild
        className='hidden h-11 rounded-full px-5 font-bold shadow-[0_10px_28px_rgba(4,30,80,0.22)] md:inline-flex'
      >
        {link}
      </Button>
    </div>
  );
};
