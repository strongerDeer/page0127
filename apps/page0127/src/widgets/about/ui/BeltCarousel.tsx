'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { bingoBannerHref } from '@/entities/reader-bingo/sources';

import { BELT_CONTROLS_SLOT } from '../model/beltControls';
import { BeltLink } from './BeltLink';

import type { HeroSlide } from '@/entities/banner/types';
import type { CSSProperties } from 'react';

import styles from './AboutHero.module.css';

/** 띠지가 넘어가는 간격 — 처음 7초였다가 "엄청 느리다"로 5초(2026-12-01 HJ) */
export const BELT_INTERVAL_MS = 5000;

/** 한 장 미는 시간 */
const SLIDE_MS = 700;

type BeltCarouselProps = {
  /** 게시 중인 배너 띠지(직접 띠지만). 1개면 넘기기 없이 그대로 */
  belts: HeroSlide[];
  /**
   * 처음 보일 띠지 — **서버가** 방문마다 무작위로 고른다(lib/pickHomeBanner).
   * 여기서 Math.random() 을 부르면 서버 HTML 과 첫 렌더가 달라 하이드레이션 불일치가 난다.
   */
  start?: number;
};

/** 버튼 자리는 페이지가 그려진 뒤 바뀌지 않으므로 구독할 것이 없다 */
const subscribeNever = () => () => {};
const findControlsSlot = () =>
  document.querySelector<HTMLElement>(`[${BELT_CONTROLS_SLOT}]`);

/** 띠지 한 장 — 배너 문구·색·배경 그림. 띠지 전체가 링크(BeltLink) */
const BeltSlide = ({
  belt,
  className,
  hidden = false,
}: {
  belt: HeroSlide;
  className: string;
  /** 지금 안 보이는 장 — 스크린리더·탭 이동에서 뺀다 */
  hidden?: boolean;
}) => (
  <BeltLink
    slideId={belt.id}
    countInAdmin={belt.countInAdmin}
    href={bingoBannerHref(belt.href)}
    cta={belt.cta}
    className={className}
    hidden={hidden}
    style={
      {
        '--belt': belt.bg,
        '--belt-ink': belt.fg,
      } as CSSProperties
    }
  >
    {belt.beltArt && (
      // 띠지 배경 그림 — 높이 꽉 차게·오른쪽 붙임, 왼쪽 끝은 띠지 색으로 흐린다.
      // 장식이라 alt 는 비운다(문구가 링크 이름). 업로드 때 항상 600px WEBP 로 줄여(SlideCard skipBelowBytes: 0) 변환 없이 쓴다
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={belt.beltArt}
        alt=''
        aria-hidden='true'
        decoding='async'
        className={styles.beltArt}
      />
    )}
    <span className={styles.beltEyebrow}>{belt.eyebrow}</span>
    <span className={styles.beltHeadSans}>
      {belt.lines[0]}
      <br />
      {belt.lines[1]}
    </span>
    <span className={styles.beltFoot}>
      {belt.sub} <span aria-hidden='true'>→</span>
    </span>
    <i aria-hidden='true' className={styles.bookmark} />
  </BeltLink>
);

const SLIDE_CLASS = `${styles.belt} ${styles.beltLink} ${styles.beltCustom}`;

/**
 * 홈 표지 띠지 — 게시 중인 배너가 여러 개면 5초마다 넘긴다(2026-12-01 HJ ③ 랜덤 시작 + 롤링, 7초→5초).
 *
 * 왜 이렇게 만들었나
 * - 서버 컴포넌트(AboutHero) 안의 "움직이는 띠지"만 클라이언트 섬으로 뺐다. 표지·제목은 그대로 서버 HTML.
 * - 모든 장을 처음부터 같은 자리에 겹쳐 그리고 transform 으로 옆으로 민다 → 띠지 크기가 안 변해 CLS 0,
 *   첫 장은 서버 HTML 그대로라 LCP 에도 영향이 없다.
 * - 시작 장은 서버가 고른다 — 홈을 몇 초 만에 떠나는 사람이 늘 1번만 보지 않게(노출 고르게).
 * - 접근성(WCAG 2.2.2 "5초 넘게 자동으로 움직이면 멈출 수 있어야"): ❚❚ 버튼, 마우스를 올리거나
 *   키보드로 들어오면 멈춤, 탭이 안 보이면 멈춤. 동작 줄이기(prefers-reduced-motion)면 자동으로 넘기지 않고
 *   점으로만 넘긴다.
 */
export const BeltCarousel = ({ belts, start = 0 }: BeltCarouselProps) => {
  const count = belts.length;
  /**
   * 지금 장 + 넘어온 방향. 방향은 1(왼쪽으로 밀기: 다음 장) / -1(오른쪽으로 밀기: 앞 장).
   * 한 상태에 같이 둔다 — 방향만 따로 두면 두 setState 가 어긋날 수 있다.
   */
  const [{ index, dir }, setView] = useState(() => ({
    index: count > 0 ? Math.min(Math.max(start, 0), count - 1) : 0,
    dir: 1 as 1 | -1,
  }));
  /** 점으로 고르기 — 오른쪽 점이면 왼쪽으로, 왼쪽 점이면 오른쪽으로 민다(2026-12-01 HJ A) */
  const goTo = (to: number) =>
    setView((v) =>
      to === v.index ? v : { index: to, dir: to > v.index ? 1 : -1 }
    );

  /** 슬라이드 묶음 — 장마다 ref 를 달지 않고 순서대로 자식을 찾는다 */
  const slidesRef = useRef<HTMLDivElement>(null);
  const shownRef = useRef(index);

  /**
   * 책 아래 버튼 자리 — 띠지는 표지 안(책 안)에 있지만 버튼은 책 밖에 둔다(2026-12-01 HJ "버튼 책 아래").
   * 띠지 그림·문구를 가리지 않게. DOM 은 다른 곳이라 포털로 그 자리에 그린다(마운트 뒤에야 찾을 수 있다).
   */
  // useSyncExternalStore: 서버·하이드레이션 땐 null(서버 HTML 과 같게), 그 뒤엔 DOM 에서 찾은 자리.
  // useEffect + setState 로 하면 렌더가 한 번 더 돈다(react-hooks/set-state-in-effect)
  const slot = useSyncExternalStore(
    subscribeNever,
    findControlsSlot,
    () => null
  );
  /** ❚❚ 버튼으로 멈춘 상태 — 사람이 고른 것이라 마우스를 떼도 그대로 */
  const [paused, setPaused] = useState(false);
  /** 마우스가 올라와 있거나 키보드 초점이 안에 있을 때 잠깐 멈춤 */
  const [holding, setHolding] = useState(false);
  /** 동작 줄이기 — 서버에선 모르므로 첫 렌더는 false, 마운트 후 맞춘다 */
  const [reducedMotion, setReducedMotion] = useState(false);
  /** 탭이 안 보이면 넘기지 않는다(돌아왔을 때 몇 장 지나 있지 않게) */
  const [pageHidden, setPageHidden] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReducedMotion(media.matches);
    const syncVisibility = () => setPageHidden(document.hidden);
    syncMotion();
    syncVisibility();
    media.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      media.removeEventListener('change', syncMotion);
      document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, []);

  /*
   * 넘기는 움직임 — CSS transition 대신 Web Animations API.
   * 왜: transition 은 "지금 자리 → 새 자리"만 알아서, 방금 나간 장(왼쪽 밖)을 다시 고르면
   * 왼쪽에서 들어오고 지금 장은 왼쪽으로 나가 둘이 엇갈렸다(지그재그, 2026-12-01 HJ).
   * 여기서는 바꿀 때마다 출발점을 방향에 맞춰 직접 정한다(2026-12-01 HJ A "방향 따라 밀기").
   * 끝나면 CSS 자리(가운데·오른쪽 밖)로 돌아간다.
   */
  useEffect(() => {
    const from = shownRef.current;
    shownRef.current = index;
    if (from === index || reducedMotion) return;
    const slides = slidesRef.current?.children;
    const incoming = slides?.[index] as HTMLElement | undefined;
    const outgoing = slides?.[from] as HTMLElement | undefined;
    if (!incoming || !outgoing || !incoming.animate) return;
    // 표지가 숨어 있으면(홈 책에서 표지를 넘겨 다른 쪽을 보는 중) 움직이지 않는다.
    // 나가는 장의 keyframe 이 visibility: visible 이라, 그대로 두면 숨은 표지를 뚫고
    // 5초마다 띠지가 지나가는 게 보였다(2026-12-03 HJ). 장 바꾸기(index)는 그대로 — 다시 보이면 새 장이 서 있다.
    if (
      slidesRef.current &&
      getComputedStyle(slidesRef.current).visibility === 'hidden'
    )
      return;
    const timing = {
      duration: SLIDE_MS,
      easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
    };
    // 빠르게 연달아 누르면 앞 움직임을 끊고 새로 시작
    for (const el of slides ?? [])
      el.getAnimations().forEach((a) => a.cancel());
    incoming.animate(
      [{ transform: `translateX(${dir * 100}%)` }, { transform: 'none' }],
      timing
    );
    outgoing.animate(
      [
        { transform: 'none', visibility: 'visible' },
        { transform: `translateX(${-dir * 100}%)`, visibility: 'visible' },
      ],
      timing
    );
  }, [index, dir, reducedMotion]);

  const autoplay =
    count > 1 && !paused && !holding && !reducedMotion && !pageHidden;

  // setInterval 대신 장마다 setTimeout — 점을 눌러 장을 바꾸면 index 가 바뀌어 5초가 처음부터 다시 센다
  useEffect(() => {
    if (!autoplay) return;
    // 자동 넘김 — 마지막 장 다음은 첫 장이지만 방향은 늘 왼쪽
    const timer = window.setTimeout(
      () => setView((v) => ({ index: (v.index + 1) % count, dir: 1 })),
      BELT_INTERVAL_MS
    );
    return () => window.clearTimeout(timer);
  }, [autoplay, index, count]);

  const controls = (
    <div
      className={styles.beltControls}
      onMouseEnter={() => setHolding(true)}
      onMouseLeave={() => setHolding(false)}
    >
      <button
        type='button'
        className={styles.beltControl}
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? '띠지 다시 넘기기' : '띠지 넘기기 멈추기'}
      >
        {/* 글자(❚❚)는 자간을 줄이면 네모(■)로 뭉개져 "정지"처럼 보였다 — 아이콘은 SVG 로 그린다 */}
        <svg aria-hidden='true' viewBox='0 0 10 10' width='10' height='10'>
          {paused ? (
            <path d='M2 1 L9 5 L2 9 Z' fill='currentColor' />
          ) : (
            <>
              <rect
                x='1.5'
                y='1'
                width='2.5'
                height='8'
                rx='0.5'
                fill='currentColor'
              />
              <rect
                x='6'
                y='1'
                width='2.5'
                height='8'
                rx='0.5'
                fill='currentColor'
              />
            </>
          )}
        </svg>
      </button>
      {belts.map((belt, i) => (
        <button
          key={belt.id}
          type='button'
          className={`${styles.beltDot} ${i === index ? styles.beltDotActive : ''}`}
          onClick={() => goTo(i)}
          aria-label={`띠지 ${i + 1}/${count} 보기`}
          aria-current={i === index ? 'true' : undefined}
        />
      ))}
    </div>
  );

  if (count === 0) return null;
  if (count === 1) return <BeltSlide belt={belts[0]} className={SLIDE_CLASS} />;

  return (
    <div
      role='region'
      aria-roledescription='carousel'
      aria-label='소식 띠지'
      className={styles.beltStack}
      onMouseEnter={() => setHolding(true)}
      onMouseLeave={() => setHolding(false)}
      onFocus={() => setHolding(true)}
      onBlur={(e) => {
        // 안쪽 요소끼리 초점이 옮겨 가는 건 "떠남"이 아니다
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setHolding(false);
      }}
    >
      {/* 자동으로 넘어갈 땐 읽어 주지 않고(off), 멈췄을 때만 바뀐 장을 알린다(WAI 캐러셀 패턴) */}
      <div ref={slidesRef} aria-live={autoplay ? 'off' : 'polite'}>
        {belts.map((belt, i) => (
          <BeltSlide
            key={belt.id}
            belt={belt}
            hidden={i !== index}
            className={`${SLIDE_CLASS} ${styles.beltSlide} ${i === index ? styles.beltSlideActive : ''}`}
          />
        ))}
      </div>

      {slot && createPortal(controls, slot)}
    </div>
  );
};
