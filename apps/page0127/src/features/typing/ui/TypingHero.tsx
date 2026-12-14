'use client';

import { useEffect, useMemo, useState } from 'react';

import { ShareButton } from '@/features/share';

import type { TypingArt, TypingTheme } from '@/entities/typing';

import s from './TypingHero.module.css';

/**
 * 온라인 필사 표지 — 이벤트 페이지 느낌(HJ 2026-11-26, B안 "표지만 이벤트풍").
 *
 * 1. 파란 원문 줄(흐린 글자)이 먼저 깔리고, 그 위를 한글 자판으로 치듯 한 글자씩 덮어 쓴다.
 *    글자마다 초성 → 초성+중성 → 완성 순서로 조합돼, 옛 타자 연습의 "쳐지는" 느낌을 낸다.
 * 2. LCD 계기판의 타수가 치는 만큼 올라가 목표에 닿는다.
 * 3. 다 치면 설명·시작 버튼이 나타난다(도트 그림 등장·상자 배경은 HJ가 과하다고 해 뺐다).
 *
 * 검색·스크린 리더용 제목은 h1 안 sr-only 로 처음부터 온전히 있고, 움직이는 글자는 aria-hidden.
 * 움직임 줄이기 설정이면 처음부터 다 친 상태로 보인다.
 */

const GOAL = 300;

const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

/** 한 글자를 치는 동안 화면에 보이는 단계들 — "왕" → ["ㅇ", "와", "왕"] */
const stagesOf = (ch: string): string[] => {
  const code = ch.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return [ch];
  const l = Math.floor(code / 588);
  const t = code % 28;
  const lv = String.fromCharCode(0xac00 + code - t);
  return t ? [INITIALS[l], lv, ch] : [INITIALS[l], ch];
};

/** 제목 전체를 치는 프레임 — 프레임마다 화면에 보일 문자열 */
const framesOf = (title: string): string[] => {
  const frames: string[] = [];
  let done = '';
  for (const ch of title) {
    for (const stage of stagesOf(ch)) frames.push(done + stage);
    done += ch;
  }
  return frames;
};

/** 참여 방법 — 이벤트 랜딩처럼 세 단계로 */
const stepsOf = (unit: string) => [
  { title: '방식 고르기', text: `명문장 · 전문 · ${unit} 고르기` },
  { title: '파란 줄 따라 치기', text: '바로 아래 줄에 똑같이' },
  { title: '랭킹에 이름 올리기', text: '비회원도 닉네임으로' },
];

const STEP_MS = 85;

/**
 * 표지 그림 — 정지 첫 프레임(20KB)을 먼저 그리고, 페이지가 다 뜬 뒤 움직이는 그림(107KB)으로 바꾼다(2026-11-30).
 * 움직이는 webp 는 파일을 끝까지 받아야 그려져서, 이 그림이 LCP 가 되면 느린 폰에서 4초대로 밀렸다.
 * 같은 크기 그림으로 src 만 바꾸면 "더 큰 새 후보"가 아니라 LCP 는 정지 그림 시점에 머문다.
 */
/** 페이지 load 가 끝난 뒤 움직이는 그림을 받아, 다 받았을 때만 바꾼다(반쯤 받은 그림으로 깜빡이지 않게) */
const useAnimatedHero = (still: string, animated: string | null) => {
  const [src, setSrc] = useState(still);

  useEffect(() => {
    if (!animated) return;
    // 움직임 줄이기 설정이면 정지 그림 그대로
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let cancelled = false;
    const swap = () => {
      const img = new Image();
      img.src = animated;
      img
        .decode()
        .then(() => {
          if (!cancelled) setSrc(animated);
        })
        // 못 받으면 정지 그림으로 둔다
        .catch(() => {});
    };
    if (document.readyState === 'complete') swap();
    else window.addEventListener('load', swap, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener('load', swap);
    };
  }, [animated]);

  return src;
};
const START_DELAY_MS = 450;

export const TypingHero = ({
  targetId,
  titleParts,
  overline,
  sharePath,
  desc,
  summary,
  unit,
  theme,
  art,
}: {
  targetId: string;
  /** 제목 덩어리 — 넓은 화면은 한 줄, 좁은 화면은 덩어리마다 한 줄씩 가운데 정렬. ['『어린 왕자』', '온라인 필사'] */
  titleParts: readonly string[];
  /**
   * 제목 위 작은 한 줄 — 원서 제목·지은이(크리스마스 캐럴 'A Christmas Carol · Charles Dickens, 1843', HJ 12/1).
   * h1 안에 들어가 검색엔진은 원서 제목까지 제목으로 읽는다. 큰 제목은 한글 그대로(한글 검색 노출).
   */
  overline?: string;
  /** "친구에게 알리기" 링크 */
  sharePath: string;
  /** 시작 버튼 위 한 줄 */
  desc: string;
  /**
   * desc 아래 작은 한 줄 정의 — "무엇을 하는 무료 페이지인지"(2026-12-02 B안).
   * desc 는 감성 문구라, AI·검색이 첫 문단으로 읽을 사실 문장을 따로 둔다.
   */
  summary?: string;
  /** 장 고르기 / 장면 고르기 */
  unit: string;
  /** 'dickens' — 크리스마스 캐럴(런던 밤, HJ 2026-12-01 C안). 없으면 기본 표지 */
  theme?: TypingTheme | null;
  /** 표지 그림 — 없으면 그림 없이 제목부터 */
  art?: TypingArt['hero'] | null;
}) => {
  const { TITLE, PART_STARTS, FRAMES } = useMemo(() => {
    const title = titleParts.join(' ');
    return {
      TITLE: title,
      PART_STARTS: titleParts.map((_, i) =>
        titleParts.slice(0, i).reduce((n, part) => n + part.length + 1, 0)
      ),
      FRAMES: framesOf(title),
    };
  }, [titleParts]);
  const STEPS = stepsOf(unit);
  // -1 = 아직 시작 전(원문 줄만 보임)
  const [frame, setFrame] = useState(-1);
  const last = FRAMES.length - 1;
  const done = frame >= last;
  const heroSrc = useAnimatedHero(art?.still ?? '', art?.animated ?? null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFrame(last);
      return;
    }
    let i = -1;
    let timer = window.setTimeout(function tick() {
      i += 1;
      setFrame(i);
      // 띄어쓰기·낫표 다음엔 살짝 쉬어 사람이 치는 박자를 낸다
      const pause = /[ 』]$/.test(FRAMES[i]) ? STEP_MS * 3 : 0;
      if (i < last) timer = window.setTimeout(tick, STEP_MS + pause);
    }, START_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [last, FRAMES]);

  const typed = frame < 0 ? '' : FRAMES[frame];
  const strokes = Math.round(GOAL * ((frame + 1) / FRAMES.length));

  const scrollToRoom = () => {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section
      className={s.hero}
      data-done={done || undefined}
      data-theme={theme ?? undefined}
    >
      {theme === 'dickens' && <span aria-hidden className={s.snow} />}
      {/* 주인공 — HJ가 그린 타자 치는 아이(2026-11-26), 배경을 투명하게 한 webp. 정지 → 움직이는 그림(useAnimatedHero) */}
      {art && (
        // eslint-disable-next-line @next/next/no-img-element -- 움직이는 webp 는 next/image 최적화 대상이 아님
        <img
          src={heroSrc}
          width={720}
          height={227}
          alt={art.alt}
          className={s.visual}
          fetchPriority='high'
          decoding='async'
        />
      )}

      <p className={s.badge}>
        <span className={s.badgeDot} aria-hidden />
        타자 연습을 겸한
        <strong>온라인 필사</strong>
      </p>

      <h1 className={s.title}>
        {overline && <span className={s.overline}>{overline}</span>}
        <span className='sr-only'>{TITLE}</span>
        <span className={s.lines} aria-hidden>
          {titleParts.map((part, i) => {
            const start = PART_STARTS[i];
            const caretHere =
              typed.length >= start &&
              (i === titleParts.length - 1 ||
                typed.length < PART_STARTS[i + 1]);
            return (
              <span key={part} className={s.part}>
                {/* 원문 줄 — 흐린 파란 글자, 자리를 미리 잡아 둬 글자가 늘어나도 줄이 흔들리지 않는다 */}
                <span className={s.source}>{part}</span>
                <span className={s.typed}>
                  {typed.slice(start, start + part.length)}
                  {caretHere && <span className={s.caret} />}
                </span>
              </span>
            );
          })}
        </span>
      </h1>

      <div className={s.meters} aria-hidden>
        <span className={s.lcd}>
          <small>타수</small>
          <b>{String(Math.max(0, strokes)).padStart(3, '0')}</b>
        </span>
        <span className={s.lcd}>
          <small>정확도</small>
          <b>100%</b>
        </span>
      </div>

      <div className={s.after}>
        <p className={s.desc}>{desc}</p>
        {summary && <p className={s.summary}>{summary}</p>}
        {/* 시작 버튼 옆에 페이지 링크 공유 — 받은 사람은 이 표지부터 본다(HJ 2026-11-30).
            사이트 규칙대로 주 동작(시작)이 오른쪽 */}
        <div className={s.ctaRow}>
          <ShareButton
            path={sharePath}
            title={TITLE}
            location='typing_page'
            label='친구에게 알리기'
            className={s.share}
          />
          <button type='button' className={s.cta} onClick={scrollToRoom}>
            필사 시작하기
            <span aria-hidden>↓</span>
          </button>
        </div>
        <ol className={s.steps}>
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <span className={s.stepNo}>{i + 1}</span>
              <span>
                <b>{step.title}</b>
                <small>{step.text}</small>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
