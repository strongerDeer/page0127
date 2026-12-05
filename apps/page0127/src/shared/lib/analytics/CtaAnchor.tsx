'use client';

import { type CtaLocation, trackEvent } from './trackEvent';

import type { ComponentProps } from 'react';

type CtaAnchorProps = ComponentProps<'a'> & {
  /** cta_click 의 location — 어드민 이벤트 현황에 이 이름으로 쌓인다 */
  location: CtaLocation;
};

/**
 * 누르면 cta_click 을 보내는 <a>. 바깥 사이트로 가는 링크(예매·공식 페이지)처럼
 * next/link 가 아닌 곳에 쓴다 — CtaLink 의 <a> 버전. 서버 컴포넌트 안에서도 이 링크 하나만 클라이언트가 된다.
 */
export const CtaAnchor = ({ location, onClick, ...props }: CtaAnchorProps) => (
  <a
    {...props}
    onClick={(e) => {
      trackEvent('cta_click', { location });
      onClick?.(e);
    }}
  />
);
