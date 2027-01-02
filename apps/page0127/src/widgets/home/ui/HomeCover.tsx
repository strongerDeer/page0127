'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';

import dynamic from 'next/dynamic';
import Image from 'next/image';

import { isPreOptimizedImageSrc } from '@repo/ui';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { toKstDateKey } from '@/shared/lib/date';
import { MyShelfIcon } from '@/shared/ui/BookMenuIcons';

import { resolveSentenceTheme } from '@/entities/daily-sentence';
import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';

import { CarrotBookmark } from '@/features/daily-sentence';

import { BELT_CONTROLS_SLOT } from '@/widgets/about/model/beltControls';
import { BeltCarousel } from '@/widgets/about/ui/BeltCarousel';
import { CoverArt } from '@/widgets/about/ui/CoverArt';

import { signupPath } from '../model/reader';

import type { HeroCover, HeroSlide } from '@/entities/banner/types';
import type { TodaySentenceState } from '@/features/daily-sentence/api/getTodaySentenceState';
import type { HomeMember } from '@/widgets/about/model/member';

import s from './HomeCover.module.css';
import details from '@/shared/ui/BookCoverDetails.module.css';

const SentenceBook = dynamic(
  () =>
    import('@/features/daily-sentence/ui/SentenceBook').then(
      (m) => m.SentenceBook
    ),
  {
    loading: () => (
      <p role='status' className='py-24 text-center'>
        문장을 여는 중이에요
      </p>
    ),
  }
);

const appIcon = '/brand/app-icon-96.webp';

type Props = {
  readSentenceAction: () => Promise<TodaySentenceState>;
  member: HomeMember | null;
  profileUnavailable?: boolean;
  cover: HeroCover | null;
  belts: HeroSlide[];
  start: number;
};

export const HomeCover = ({
  readSentenceAction,
  member,
  profileUnavailable = false,
  cover,
  belts,
  start,
}: Props) => {
  const [open, setOpen] = useState(false);
  const [sentence, setSentence] = useState<TodaySentenceState | null>(null);
  const [returning, setReturning] = useState(false);
  const reading = !!sentence && !returning;
  const noteOrigin = reading ? (open ? 'room' : 'cover') : undefined;
  const roomLeaf = useRef<HTMLDivElement>(null);
  const [actionSlot, setActionSlot] = useState<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const hero = useRef<HTMLElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  // 닫는 동안에도 종이 뒷면과 하단 버튼이 남아 있어야 전환이 끊기지 않는다.
  useEffect(() => {
    if (!returning) return;
    let cancelled = false;
    const turns = roomLeaf.current?.getAnimations() ?? [];
    void Promise.allSettled(turns.map((turn) => turn.finished)).then(() => {
      if (cancelled) return;
      setSentence(null);
      setReturning(false);
    });
    return () => {
      cancelled = true;
    };
  }, [returning]);

  async function showSentence() {
    if (returning) {
      setReturning(false);
      requestAnimationFrame(() => back.current?.focus({ preventScroll: true }));
      return;
    }
    trackEvent('cta_click', { location: 'home_sentence' });
    setLoading(true);
    setFailed(false);
    try {
      const state = await readSentenceAction();
      setSentence(state);
      requestAnimationFrame(() => {
        hero.current?.scrollIntoView({ block: 'start' });
        back.current?.focus({ preventScroll: true });
      });
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  function closeSentence() {
    setReturning(true);
    requestAnimationFrame(() => {
      hero.current
        ?.querySelector<HTMLElement>('[data-sentence-start]')
        ?.focus();
    });
  }
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const theme = cover?.style === 'custom' ? cover : null;
  const toggle = (next: boolean) => {
    setOpen(next);
    requestAnimationFrame(() =>
      (next ? closer : opener).current?.focus({ preventScroll: true })
    );
  };
  const roomHref = member ? '/library/room' : '/' + OFFICIAL_USERNAME + '/room';
  return (
    <section
      id='book-cover'
      ref={hero}
      aria-label='서재 표지'
      className={s.hero}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        if (!e.currentTarget.contains(e.target as Node)) return;
        if (reading) closeSentence();
        else if (open) toggle(false);
      }}
    >
      {failed && (
        <p role='alert' className='pt-3 text-center text-sm'>
          문장을 열지 못했어요. 당근을 다시 눌러 주세요.
        </p>
      )}
      <div className={s.stage}>
        <div
          data-cover-book=''
          className={s.book + ' ' + details.defaults}
          data-open={open || reading}
          data-note={noteOrigin}
          style={
            theme
              ? ({ '--cover': theme.bg, '--ink': theme.fg } as CSSProperties)
              : undefined
          }
        >
          <div className={details.pageEdges} />
          <CarrotBookmark
            onOpen={reading ? closeSentence : showSentence}
            expanded={reading}
            loading={loading}
            label='오늘의 문장 뽑기'
            className={s.carrot}
          />
          {sentence && (
            <div
              className={s.note}
              aria-label='오늘의 문장'
              role='region'
              aria-hidden={returning}
              inert={returning}
            >
              <SentenceBook
                {...sentence}
                autoStart={reading}
                variant='home'
                actionSlot={actionSlot}
                theme={resolveSentenceTheme(toKstDateKey(new Date()))}
              />
              <button type='button' ref={back} onClick={closeSentence}>
                <ArrowLeft size={16} aria-hidden />
                {open ? '서재로 돌아가기' : '표지로 돌아가기'}
              </button>
            </div>
          )}
          <div ref={roomLeaf} className={s.roomLeaf}>
            <div className={s.room} inert={!open || reading}>
              <button
                type='button'
                className={s.close}
                hidden={reading}
                ref={closer}
                onClick={() => toggle(false)}
                aria-label='표지로 돌아가기'
              >
                <ArrowLeft size={20} />
              </button>
              <CtaLink
                location={member ? 'home_cover_room' : 'home_cover_official'}
                prefetch={false}
                href={roomHref}
                className={s.visit}
              >
                <span className={s.view}>
                  <span />
                </span>
                <strong>
                  {member ? '내 서재 둘러보기' : '공식 서재 둘러보기'}
                  <ArrowRight size={18} />
                </strong>
              </CtaLink>
            </div>
            <div className={s.verso} aria-hidden>
              <span>page0127.</span>
            </div>
          </div>
          <div className={s.lid}>
            <div className={s.front} inert={open || reading}>
              <div className={s.cloth} data-custom={!!theme}>
                {theme?.art && <CoverArt art={theme.art} />}
                {theme?.showNumber && (
                  <b aria-hidden>{theme.number ?? '0127'}.</b>
                )}
                <h1>
                  {theme?.title ||
                    (member ? (
                      <>
                        <span>{member.displayName}의 서재</span>오늘의{' '}
                        <em>한 장</em>을 열어요
                      </>
                    ) : (
                      <>
                        읽은 책이 쌓일수록
                        <br />내 <em>취향</em>이 보여요
                      </>
                    ))}
                </h1>
                <Image
                  unoptimized={isPreOptimizedImageSrc(appIcon)}
                  src={appIcon}
                  alt='page0127.'
                  width={36}
                  height={36}
                  className={s.brand}
                />
              </div>
              <button
                className={s.turn}
                type='button'
                aria-label='책 펼치기'
                ref={opener}
                onClick={() => {
                  trackEvent('cta_click', { location: 'home_cover_open' });
                  toggle(true);
                }}
              >
                {!theme && <span className={s.window} />}
                <span className={s.corner}>
                  <ArrowLeft size={21} />
                </span>
              </button>
              {belts.length ? (
                <BeltCarousel belts={belts} start={start} />
              ) : (
                <CtaLink
                  location='home_about'
                  href='/about'
                  className={s.band}
                  prefetch={false}
                >
                  <small>page0127.</small>
                  <strong>
                    한 권의 책에서 시작하는
                    <br />
                    나만의 독서 기록
                  </strong>
                  <span>
                    서비스 소개 <ArrowRight size={14} />
                  </span>
                </CtaLink>
              )}
            </div>
            <button
              className={s.paper}
              inert={!open || reading}
              onClick={() => toggle(false)}
              type='button'
              aria-label='앞표지 덮기'
            >
              <span />
            </button>
          </div>
        </div>
      </div>
      {belts.length > 1 && (
        <div
          {...{ [BELT_CONTROLS_SLOT]: '' }}
          className={s.controls}
          inert={open || reading}
        />
      )}
      <div className={s.actionBar} data-note={noteOrigin}>
        <div
          ref={setActionSlot}
          className={s.sentenceActions}
          inert={!reading}
        />
        <div className={s.doors} inert={reading}>
          {profileUnavailable ? (
            <button type='button' onClick={() => window.location.reload()}>
              <strong>
                <MyShelfIcon size={19} />내 서재 다시 불러오기
              </strong>
              <span>프로필을 잠시 불러오지 못했어요.</span>
            </button>
          ) : (
            <CtaLink
              observeHome
              location={member ? 'home_cover_library' : 'home_cover_join'}
              prefetch={false}
              href={member ? '/' + member.username : signupPath}
            >
              <strong>
                <MyShelfIcon size={19} />
                {member ? '내 서재 가기' : '내 서재 만들기'}
              </strong>
              <span>
                {member ? '읽는 책과 문장 기록하기' : '읽은 책과 문장을 한곳에'}
              </span>
            </CtaLink>
          )}
          <CtaLink
            observeHome
            location='home_cover_taste'
            prefetch={false}
            href='/taste-test?from=home_cover_taste'
          >
            <strong>
              <Sparkles size={19} />
              독서 성향 테스트
            </strong>
            <span>1분 만에 내 유형 찾기</span>
          </CtaLink>
        </div>
      </div>
    </section>
  );
};
