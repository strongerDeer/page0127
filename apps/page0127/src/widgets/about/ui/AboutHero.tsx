import Image from 'next/image';
import Link from 'next/link';

import { Button } from '@repo/ui';

import { CarrotBookmark } from '@/features/daily-sentence';
import { ShareSheetButton } from '@/features/share';

import { BELT_CONTROLS_SLOT } from '../model/beltControls';
import { BeltCarousel } from './BeltCarousel';
import { CoverArt } from './CoverArt';

import type { HomeMember } from '../model/member';
import type { HeroCover, HeroSlide } from '@/entities/banner/types';
import type { CSSProperties } from 'react';

import styles from './AboutHero.module.css';

type AboutHeroProps = {
  /** "내 책장 만들어 보기"가 갈 곳 — 홈에선 같은 페이지의 맛보기 장(#book-ch-first-impression) */
  startHref?: string;
  roomTrialHref?: string;
  /** "어떻게 쓰나요?"가 갈 곳 */
  guideHref?: string;
  /** 로그인 사용자 — 있으면 버튼이 "내 서재로·서재 이미지 저장"으로 바뀐다 */
  member?: HomeMember | null;
  /**
   * 어드민 배너 띠지(직접 띠지만) — 있으면 띠지 문구를 갈아 끼운다(제목=큰 문장, 설명=아랫줄, 띠지 전체가 링크).
   * 여러 개면 5초마다 넘긴다(BeltCarousel, 2026-12-01 HJ). 없으면 기본 띠지 문구.
   * 예전엔 표지 위에 배너 칸이 따로 있어 표지를 화면 아래로 밀었다(2026-11-17).
   */
  belts?: HeroSlide[];
  /** 처음 보일 띠지 번호 — 서버가 방문마다 고른다(lib/pickHomeBanner) */
  beltStart?: number;
  /**
   * 기념일 표지(2026-11-17 HJ) — 앞표지 색·제목·그림·숫자를 갈아입힌다. 띠지와 따로 고른다:
   * 띠지가 넘어가도 표지는 그대로(2026-12-01 HJ "배너랑 표지 분리").
   */
  cover?: HeroCover | null;
};

// 표지 제목에서 돌아가는 단어. 스크린리더·검색엔진은 첫 단어로 고정된 문장을 읽는다.
const ROLLING_WORDS = ['취향을', '계절을', '마음을'] as const;

/**
 * 홈 첫 화면 — 책상 위에 놓인 책 한 권(2026-11-17 HJ "홈을 한 권의 책으로" ① 표지·펼침)
 *
 * 표지가 곧 히어로다. 제목(h1)은 표지 위의 진짜 글자라 서버 HTML 에 그대로 있다.
 * 스크롤하면 표지가 왼쪽으로 열리고 책 속으로 들어가 첫 쪽이 1장이 된다(홈에선 HomeBook 이 data-cover-* 를 움직인다).
 *
 * 성능 원칙 (HJ "최대한 성능 고려")
 * - 서버 컴포넌트. 홈의 책 모드에선 HomeBook 이 펼침·확대를 맡고, 그 밖(책 모드 전·다른 페이지)에선
 *   CSS 스크롤 연동 애니메이션(animation-timeline)으로 표지만 연다. 동작 줄이기에선 덮인 표지로 멈춰 있다.
 * - 웹폰트는 띠지 명조 서브셋 6.8KB 하나(앞·뒤 띠지 문장 27자만 담음 — 기기 명조는 기기마다 모양이 달라 고정).
 * - 이미지 1장: 앱 아이콘 96px WebP(3KB). 표지 질감·그림자·바코드는 전부 CSS.
 * - 표지 장식(0127. 음각·띠지·책갈피)은 aria-hidden — 읽는 순서는 제목 → 부제 → 버튼.
 */
export const AboutHero = ({
  startHref = '/',
  roomTrialHref,
  guideHref = '#steps',
  member = null,
  belts = [],
  beltStart = 0,
  cover: coverTheme = null,
}: AboutHeroProps) => {
  const cover = coverTheme?.style === 'custom' ? coverTheme : null;
  // 표지·책갈피·0127. 음각이 모두 --cover 를 쓰므로 변수만 바꾸면 함께 갈아입는다
  const frontStyle = cover
    ? ({ '--cover': cover.bg, '--cover-ink': cover.fg } as CSSProperties)
    : undefined;

  return (
    <section
      aria-labelledby='about-title'
      className={styles.desk}
      data-cover-member={member ? '' : undefined}
    >
      <div className={styles.stage}>
        <div
          data-cover-book=''
          className={`${styles.book} ${belts.length > 1 ? styles.bookWithControls : ''}`}
        >
          {/* 책 몸통: 종이 단면(오른쪽·아래)과 표지 안쪽의 첫 쪽 */}
          <div aria-hidden='true' className={styles.pagesBottom} />
          <div aria-hidden='true' className={styles.pagesEdge} />
          <div aria-hidden='true' data-cover-leaf='' className={styles.leaf}>
            <span className={styles.leafChapter}>제1장</span>
            <span className={styles.leafTitle}>왜 page0127.인가요</span>
          </div>

          {/* 오늘의 문장 입구 — 책장 사이에 꽂힌 당근(HJ 2026-11-24). 표지(lid)보다 먼저 그려 표지 뒤에 깔린다 */}
          <CarrotBookmark />

          <div data-cover-lid='' className={styles.cover}>
            <div className={styles.front} style={frontStyle}>
              {cover?.art && <CoverArt art={cover.art} />}
              {(!cover || cover.showNumber) && (
                // 큰 음각 숫자 — 기념일 표지는 1225 처럼 바꿀 수 있다(2026-12-01 HJ).
                // 그림이 깔린 표지에선 곱하기 섞기(.bigNumOverArt)로 그림이 숫자 모양대로 비쳐 보인다
                <span
                  aria-hidden='true'
                  className={`${styles.bigNum} ${cover?.art ? styles.bigNumOverArt : ''}`}
                >
                  <span className={styles.bigNumDigits}>
                    {cover?.number ?? '0127'}
                  </span>
                  <i>.</i>
                </span>
              )}
              <div className={styles.titleRow}>
                <h1 id='about-title' className={styles.title}>
                  {cover?.title ? (
                    // 기념일 제목은 눈에만 바꾼다 — 검색엔진·스크린리더는 서비스 소개 문장을 그대로 읽는다
                    <>
                      <span className='sr-only'>
                        읽은 책을 꽂아 두면, 책장이 {ROLLING_WORDS[0]} 말해
                        줍니다
                      </span>
                      <span aria-hidden='true' className={styles.customTitle}>
                        {cover.title}
                      </span>
                    </>
                  ) : (
                    <>
                      읽은 책을 꽂아 두면,
                      <br />
                      책장이 <span className='sr-only'>{ROLLING_WORDS[0]}</span>
                      <span aria-hidden='true' className={styles.roll}>
                        {[...ROLLING_WORDS, ROLLING_WORDS[0]].map((w, i) => (
                          <span key={i}>{w}</span>
                        ))}
                      </span>{' '}
                      말해 줍니다
                    </>
                  )}
                </h1>
                {/* 출판사 마크 자리 — 작게, 정면으로. unoptimized: 이미 96px WebP(3KB)라
                  이미지 변환 함수를 거칠 필요가 없다(Vercel 이미지 변환·CPU 절약) */}
                <Image
                  src='/brand/app-icon-96.webp'
                  alt=''
                  aria-hidden='true'
                  width={48}
                  height={48}
                  unoptimized
                  className={styles.mark}
                />
              </div>
              <p className={styles.subtitle}>읽은 책이 쌓여 책장이 됩니다</p>

              {/* 띠지 — 실제 책처럼 표지 아래를 감싸는 종이 띠. 숫자 아랫단을 살짝 가린다.
                어드민 배너가 있으면 그 문구로 갈아 끼우고 띠지가 링크가 된다 */}
              {belts.length > 0 ? (
                <BeltCarousel belts={belts} start={beltStart} />
              ) : (
                <div aria-hidden='true' className={styles.belt}>
                  <span className={styles.beltEyebrow}>
                    2026 독서 기록 서비스
                  </span>
                  <span className={styles.beltHead}>
                    “읽은 책이 쌓이면,
                    <br />
                    책장이 나를 소개한다”
                  </span>
                  <span className={styles.beltFoot}>
                    한 권을 꽂는 순간, 당신의 서재가 시작됩니다
                  </span>
                  <i className={styles.bookmark} />
                </div>
              )}
            </div>
            {/* 표지 안쪽(면지) — 펼치면 보인다 */}
            <div aria-hidden='true' className={styles.endpaper} />
          </div>

          {/* 띠지 넘기기 버튼 자리 — 띠지가 여러 장일 때만. 책 상자 바로 밑에 붙여(absolute) 흐름 자리를 차지하지 않는다:
            창이 낮아도 책 끝 바로 아래에 보이고, 아래 버튼을 밀지 않아 CLS 0 */}
          {belts.length > 1 && (
            <div
              {...{ [BELT_CONTROLS_SLOT]: '' }}
              className={styles.beltControlsSlot}
            />
          )}
        </div>

        <div data-cover-cta='' className={styles.cta}>
          <p className={styles.lead}>
            한 권 꽂는 데 10초, 평가한 완독 책 다섯 권이 모이면 취향 노트가
            나와요.
          </p>
          <div className='flex flex-wrap justify-center gap-2.5'>
            {member ? (
              // 이미 서재가 있는 사람 — 체험 대신 자기 책장으로, 그리고 자랑하러
              <>
                <Button asChild size='lg'>
                  <Link href={`/${member.username}`}>내 서재로</Link>
                </Button>
                <ShareSheetButton
                  location='about'
                  path={`/${member.username}`}
                  imagePath={`/${member.username}/story-image`}
                  fileName={`page0127-${member.username}.png`}
                  title={`${member.displayName}님의 서재`}
                  sheetTitle='서재 이미지 저장'
                  triggerLabel='서재 이미지 저장'
                  downloadOnly
                  prominent
                />
              </>
            ) : (
              <>
                {/* 로그인으로 바로 보내지 않는다 — 고르고 책장이 서는 체험은 홈에 있다 */}
                <Button asChild size='lg'>
                  <Link href={startHref}>내 책장 만들어 보기</Link>
                </Button>
                <Button asChild size='lg' variant='secondary'>
                  <Link href={guideHref}>어떻게 쓰나요?</Link>
                </Button>
                {roomTrialHref && (
                  <Button asChild size='lg' variant='secondary'>
                    <Link href={roomTrialHref}>자라는 서재 미리보기</Link>
                  </Button>
                )}
              </>
            )}
          </div>
          <p aria-hidden='true' className={styles.hint}>
            <span className={styles.hintFine}>
              스크롤하거나 → 키를 누르면 책이 펼쳐져요
            </span>
            <span className={styles.hintTouch}>위로 밀면 책이 펼쳐져요</span>
          </p>
        </div>
      </div>
    </section>
  );
};
