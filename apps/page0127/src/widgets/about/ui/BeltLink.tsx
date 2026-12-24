'use client';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { countBannerClick } from '@/entities/banner/api/countBannerClick';

type BeltLinkProps = {
  slideId: string;
  countInAdmin?: boolean;
  href: string;
  cta: string;
  className: string;
  /** 기념일 띠지 색(--belt·--belt-ink) */
  style?: React.CSSProperties;
  /**
   * 롤링 띠지에서 지금 안 보이는 장(BeltCarousel) — 겹쳐 그려 둔 채 투명할 뿐이라
   * inert 로 클릭·탭 이동·스크린리더에서 모두 뺀다
   */
  hidden?: boolean;
  children: React.ReactNode;
};

/**
 * 어드민 배너를 단 띠지 — 띠지 전체가 링크다.
 * 예전 배너 캐러셀(HeroBanner)과 같은 두 가지를 센다: GA cta_click(+슬라이드 id)과 어드민 클릭 수.
 */
export const BeltLink = ({
  slideId,
  countInAdmin = true,
  href,
  cta,
  className,
  style,
  hidden = false,
  children,
}: BeltLinkProps) => (
  <a
    href={href}
    className={className}
    style={style}
    inert={hidden}
    onClick={() => {
      trackEvent('cta_click', {
        location: 'cover_belt',
        label: cta,
        slide_id: slideId,
      });
      if (countInAdmin) countBannerClick(slideId);
    }}
  >
    {children}
  </a>
);
